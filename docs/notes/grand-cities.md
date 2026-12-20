# Design notes: Grand cities

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/world/city/infill.js`

GRAND CITIES, Part 6: built density (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md, "Crowding"). The empty
lots along a town's streets fill with townhouses (townhouse.js) standing shoulder to shoulder, so a street reads as a
continuous frontage. Outside only: no interior, the door shut for good (owner's call). Pure: from the town's blocks,
its walkers' grid and what already stands, the same houses on every client. In the town's frame (x, z in metres,
the grid's cells NAV_CELL across).
  - Streets are the grid's road cells (ground tiles 46, 47 and 55: weight 15 in cityNavigation.js), the same in every
    climate. Each street's edge is traced into straight runs (the cells beside it on one line, one of eight ways);
    along a run the houses are set side by side, their fronts a step back from the street, their doors to it.
  - A house stands on open ground: walkable, never a road, never a door's way to the street, a flat or quest marker,
    a yard or quay (`avoid`), a flight of the raised ground (`keep`), and one level all under it.
  - Every door keeps its way out: the shortest walk from each door to a road is kept free, three cells wide.
  - Capitals fill most and build tallest; villages and hamlets not at all. Gaps are left now and then: an alley, a
    garden.

## `src/world/city/propPlan.js`

GRAND CITIES, Part 7: where a town's street pieces stand (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md,
"Street dressing"). Pure: from the town's blocks, its walkers' grid, its buildings and what is already there, the
same list on every client. In the town's frame (x, z in metres, the grid's cells NAV_CELL across, y the raised ground).
  - Doors: a shop's trade sign on a bracket beside its door, a striped awning over half of them, a wall lantern
    beside a tavern's, temple's, bank's or hall's; a bench and barrels by a tavern, barrels by a merchant, a tub of
    flowers by a house. A door's lane (3 m out from it) is never used.
  - Squares: the town's largest open paved grounds (by rank) get a landmark at their middle (a fountain, a statue, a
    market cross or a well), market stalls ringed round it, facing it, the stock of each beside it, a handcart,
    benches, tubs and lanterns (rune lanterns in cities and capitals), a pillory and banner poles at the edge.
  - Streets: along each kerb (streetLines.js), lanterns at a steady pace; in wide streets, tubs and benches before
    houses and crates, barrels and sacks before shops between them, backs to the houses, never in a narrow lane.
Every ground piece stands on open, walkable, level ground (one terrace level, off a flight), clear of flats, yards,
quays and the clock tower's square (`avoid`), and its cells are cut out of the walkers' grid (propBuild.js).

## `src/world/city/groundTowers.js`

GRAND CITIES, Part 1: the towers that stand on a town's own ground and walls, not in a building
(docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md). Pure, from the town's blocks alone, in the town's frame
(block grid origin, y up, ground at 0), so every client raises the same ones:
  - a crown on each corner tower of the walls (model 444): a spire, or a dome in the desert, on four short posts, so
    the corner's platform keeps its head room;
  - two round towers outside each city gate (446/447), flanking the passage, roofed with a cone in the north;
  - round towers outside the long wall runs of cities and capitals, around the runs' piers, every few piers;
  - a clock tower on the town's widest paved open ground, in cities and capitals of the north.
Ground towers keep clear of every model that touches the ground, every flat (people, signs, quest markers), the
player yards and ports, and each other; the people's walking grid is carved round them (`carveTowerFeet`). All are
built outside the wall's walkway, so the wall top stays a path.

## `src/world/city/pavingArt.js`

GRAND CITIES, Part 5: the town paving's pictures (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md, "Lanes and
squares"). A ground set holds Daggerfall's 56 ground records; the tilemap's byte has room for 64, so the eight
after them are the towns': setts (cobbles) in a city's streets, large flags in its squares, packed earth in a
village, and the paving's edges toward dirt and grass made again with each. Every picture is painted from the set's
own tiles, so a desert, a swamp or a winter set and a texture pack's tiles each give their own paving:
  - the stone's colours are the set's paving (record 46), by brightness, so setts and flags wear its hue;
  - packed earth is the set's dirt (record 1), smoothed and lightened, with a few stones trodden in;
  - an edge (records 47 and 55, paving and dirt, paving and grass) keeps the set's own dirt or grass and its own line,
    found by colour, and the new paving fills the other side behind a row of kerb stones.
Pure: layers in ({ width, height, colors } RGBA, the shape a ground set uploads), layers out.

## `src/world/city/yardPlan.js`

GRAND CITIES, Part 5: yards and gardens (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md, "Gardens and
yards"). Open ground left between a town's houses becomes used: fenced kitchen gardens, work yards with a woodpile and
a washing line, and the odd well, so a block's back lots read as lived in, not left over. Pure: from the walkers'
grid and what already stands (run after the townhouses, before the street pieces), the same lots on every client. In
the town's frame (x, z metres, cells NAV_CELL across); pieces from props/yard.js and props/market.js.
  - A lot is a rectangle of whole cells, every one walkable, not a road, not kept free (keptGround.js: door ways,
    flats, flights, yards and quays), in the town proper and on one level; no road touches it, a house or wall stands
    within two cells of it (between houses, never out in a field), and lots keep a cell apart.
  - Fences run round a garden or a yard in whole 2.4 m lengths, a gate left in the side nearest the street; a
    drystone wall has a pier at each corner and either side of its gate.
  - Villages and hamlets have the most room and the most gardens; a few wells in every town.

## `src/world/city/bridgePlan.js`

GRAND CITIES, the skyline: where covered bridges (skybridge.js) cross a street, between two of the town's townhouses
(infill.js) that face each other across it. Pure: from the placed houses, their storeys and the walkers' grid, the same
bridges on every client. In the town's frame (x, z metres, the grid's cells NAV_CELL across).
  - Both houses stand three storeys or more, their fronts face each other (within `face`), and their second floors
    (storey index 2, the floor the bridge stands on) lie level within `level`; the bridge's roof stays under both eaves.
  - The street between the two second-floor fronts is `span` wide, and the houses overlap along it by the bridge's
    width and a margin, so its ends sit square in both walls.
  - The ground under it is open: walkable all the way across (a street, never a building or a hole), and no flat
    (a tree, a quest marker) stands under it.
  - Capitals bridge most; towns a couple; villages none. One bridge to a house, and bridges stand apart.

## `src/world/city/infillBuild.js`

GRAND CITIES, Part 6: what the infill houses (infill.js, townhouse.js) wear: the pictures of the nearest house that
wears a house's wall set (a window bay 1.2 to 2.2 m across, a storey 2.6 to 4.2 m) and has a roof, so a street keeps
its look.

## `src/world/city/kerbPlan.js`

GRAND CITIES, Part 5: where a city's kerbs run (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md, "Lanes and
squares": kerb stones and a gutter where paving meets a wall or the grass). Read from the town's ground tiles after
the paving (townPaving.js), the same on every client:
  - a paving tile (setts, flags) is paving to all four sides;
  - an edge tile (the cities' 59, 60) is paving in one corner's half, its border corner to corner: the
    corner is its turn's (Daggerfall's towns agree, 97% of the edges whose neighbours tell: t0 east-north, t1
    east-south, t2 west-south, t3 west-north; pavingArt.js draws the cities' edges with that straight border);
  - a kerb runs along every side of the paving that meets other ground (dirt, grass, a path, water, a building's
    ground), and along every edge tile's border; where a wall stands just across it, a gutter alone.
Runs are joined end to end along a straight line and mitred where they turn, so a corner closes.

## `src/world/city/props/hall.js`

GRAND CITIES, the skyline (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md, "a covered market hall"): the
market house that stands in a capital's or a city's largest square, a big shape that reads from across the town, as
the market halls of Calpheon and Hernand do. An open arcade of stone arches on a low plinth (the market walks in under
it), a limewashed, timber-framed hall jettied out over it, a tall tiled roof with gables, and a clock lantern on the
ridge with a bronze finial. Its ground floor stays open: the arches are 2.2 m to the springing and 2 m across.
In the desert it is a souk's covered market instead (`style` 'desert', biomeLook.js): taller pointed arches, a flat
roof behind a crenellated parapet, a drum and a dome of glazed tiles over the middle, a little domed kiosk at each
corner. The mountains' and swamps' halls keep the Breton shape in their own stone and roofs (biomeLook.js swaps the
pictures), their lantern spire shingled. Stands on the ground at its origin, its long sides along x, its front toward
-z. Pure.

## `src/world/city/townPaving.js`

GRAND CITIES, Part 5: which of a town's ground tiles take the towns' paving (pavingArt.js) (docs/archive/superpowers/specs/
2026-12-06-grand-cities-design.md, "Lanes and squares"). A town's ground is its blocks' own tiles, written into the
map pixel's tilemap by setLocationTiles (terrainTiles.js); this reads the same blocks the same way and, after the
terrain is made, gives the paving its picture by the town's rank and the part of town:
  - a capital or a city: setts in its streets, their courses laid across the street; large flags in its squares;
  - a town: flags in its squares, its streets as they were;
  - a village or a hamlet: packed earth for its paving.
A square is paving that fills a window `square` tiles across. The paving's edges toward dirt and grass (records 47
and 55) take the edge made with the street's paving, in the same turn. Only the tilemap's picture changes: the
walkers' grid and everything else that reads a town's ground keep its blocks' own records.
