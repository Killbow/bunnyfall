# Wild Forests: woods that feel like real forests

Design, 2026-12-05. Status: written on the owner's go-ahead ("go with what feels right for the request"). The owner
handed over both the what and the how; every choice below is the designer's call unless it says otherwise.

## Intent and the why

The owner wants "forests that feel like real forests", not "just flat boring forests". Wild Lands Part 1 carved the Iliac
Bay into ridges and valleys; the woods should read that land. Today (pictures: `tools/shots/wild/*-before.png`, spots
`*-edge`, `*-in`, `*-high` in `tools/wildLandsSpots.json`) a wood is one tree picture per tile on a regular lattice,
all about one age, standing on meadow grass even deep inside, with no deadfall, no edge, no understory, and no tie to
the land: a valley floor, a ridge crest and a stream bank grow the same wood.

What a rider should feel walking in: the light drops and the grass gives way to a dark floor of ferns, moss and leaf
litter; a few huge old trees stand among younger ones; a giant lies where it fell, its root plate torn up, and a
clutch of saplings fills the gap it left; valley bottoms are tall and dense, crests thin out to wind-bent conifers and
snags; now and then the trees open onto a glade with something in it. Each climate has its own wood.

## What exists (and is kept)

- **Real Forests** (`terrainNature.js` `forestTiles`, feature row `real-forests`, online-forced): a warped Perlin
  field (`forestAt`) clusters trees into woods; places pull it up (dungeons hidden) or down (towns in clearings).
  One draw per 6.4 m tile, a tree or an undergrowth record of the climate's nature archive.
- **Low Poly Trees** (`lowPolyTrees.js`, `treesHost.js`): 3D prefabs for archives 500 to 511 within 140 m, far
  pictures beyond; scale per tree from `lptVariety` (0.6 to 1.4). Gameplay (colliders, cover, Logging) reads the
  classic flat data.
- **Bantha jungle** (`jungleNature.js`): the one layered forest (emergents, canopy, young trees, palms, floor cover,
  groves by noise, elevation and glade light). It stays as it is; its ideas are generalised.
- **Grass** (`labGrass.js`, `grassMeadow.js`, wired in `airFrame.js`), with the jungle's floor carpet paired to the
  meadow (`jungleFloorHost.js`: it claims points, the meadow yields). Grass keeps off rock (`keepOffRock`).
- **Rock paint** (`rockPaint.js`): rock from 22 to 30 degrees by the ground normal.
- The nature archives already hold what a richer wood needs: stumps (19, 20), snags (24, 30), fallen logs (31),
  mushrooms (508: 22, 23), ferns and shrubs, and Low Poly Trees has 3D models for most of them.

## Goals

1. **Woods follow the land**: dense and tall in valleys and hollows, thinner on slopes, sparse and wind-bent on crests,
   none on bare rock; wet-ground trees by water; open lanes along streams.
2. **Age and structure**: old giants (rare, deep, mostly low ground), mature canopy, young trees and saplings in gaps
   and at edges, standing dead snags, stumps.
3. **Deadfall**: fallen trunks, upturned root plates of fallen giants, log piles, stumps, so the floor has things on it.
4. **A forest floor**: under the canopy the ground darkens and the meadow gives way to ferns, low shrubs, leaf litter,
   moss and mushrooms; the edge has a band of shrubs and saplings (a woodland mantle).
5. **Glades with something in them**: rare openings deep in woods, each with a centrepiece.
6. **Each climate its own wood** (generalising what Bantha does), see "Climates".

## Non-goals

- The Bantha jungle (kept as is), deserts (no forests), towns' own trees and home yards.
- Discovery sites, camps, hermits, shrines with stories (the later exploration project); landmarks (sibling session).
- Ground heights (the cliffs and rivers session owns them), new water.
- Animals, birds, light shafts (atmosphere project).

## Anti-goals (a failure even if it works)

- Players seeing different woods: placement is a pure function of world position and world data (the shaped ground,
  tiles, roads, places), never of a setting or preset.
- Trees or deadfall on roads, tracks, in towns, on dungeon doors, World of Daggerfall sites, rock formations, bare rock,
  water, beaches, passes and (when the sibling lands them) river channels.
- A frame-rate loss a mid-range PC player notices with the default preset.
- Journeys, enemies or raid waves stuck on deadfall.
- A uniform look swapped for a different uniform look: variety must hold at every scale (100 m, 1 km, 10 km).

## Approaches considered

1. **Retune Real Forests' numbers** (density, noise): cheap, but still one picture per tile on a lattice with no ages,
   floor or deadfall. It would be a denser flat forest.
2. **A new forest renderer** (own instanced tree system with generated trees): full control, but throws away Low Poly
   Trees' 253 models, their impostors, seasons, cover and Logging, and doubles the tree cost.
3. **A forest law over the existing machinery, plus two new layers (chosen).** A new pure placement law decides where
   each tree, snag, stump and log stands, how old (its scale), and which record, from the land; Low Poly Trees,
   colliders, cover and Logging keep drawing and reading those flats unchanged. Two new layers add what flats cannot:
   a forest floor (ground tint and a floor carpet, modelled on the jungle's), and a deadfall kit of generated meshes
   (fallen giants with root plates) modelled on the rock formations.

## The design

Switch: Features row **`wild-forests`** (pref `wildForests`, enhanced skin, initial on, online-forced like
`real-forests`, `wildForestsOn` beside `realForestsOn` in `src/scenes/shared.js`). It needs Real Forests; off restores
today's woods exactly.

### Part 1: The forest law (`src/world/forest/forestLaw.js` and friends)

Runs in the terrain worker in place of `layoutForests` / `forestTiles` when the switch is on, with the same inputs plus
a halo of ground. Everything is hashed on world tiles (`tileDraw`), so seams agree.

- **Land reading** per 4-tile lattice point (and interpolated): slope (from the samples), **hollowness** (height
  relative to the mean in a ring about 40 m out, read through `ghostSampler` past the pixel edge so seams agree; negative
  is a valley or hollow, positive a crest), **aspect** (north-facing or south-facing slope), **wetness** (near water
  tiles, low hollow), **rock** (`rockShareAt` of the normal: no tree where rock wins; scree thins).
- **Stand density** = Real Forests' `forestAt` (kept, so woods stay where they are) shaped by the land: valleys up,
  crests down, steep down, rock off. Groves: a second noise clusters trees into stands with gaps, so spacing is not a
  lattice. Placement stays one candidate per tile with a jittered spot (keeps cost and the verge tests), but tiles in a
  stand's heart may take a second, smaller tree (understory) at a spacing test.
- **Age**: each tree gets a scale `ts` from an age draw: sapling (0.35 to 0.55), young (0.55 to 0.8), mature (0.8 to
  1.3), old (1.3 to 1.6), giant (1.8 to 2.5; rare, deep wood, low ground, at least about 30 m apart, only big-crowned
  records). Edges and gaps skew young; valley hearts skew old.
- **Species roles**: per nature archive, its tree records sorted into roles (broadleaf, conifer, giant-able, twisted,
  snag, stump, log, shrub, fern, flower, mushroom), in a table in the law. Conifers take crests, high ground and
  north-facing slopes; broadleaf takes valleys and south faces; wet-ground records take water margins; snags and
  stumps scatter by age and on crests; a giant often has a stump field or log near it.
- **Edges**: within about 10 m of a wood's edge (the stand density's gradient), shrubs and saplings thicken (a
  mantle), so a wood has a hem instead of a hard line.
- **Glades**: one candidate per cell of 32 tiles (about 205 m), kept by hash where the wood is deep (rare: roughly one
  in eight deep cells); radius 10 to 22 m; the law clears it and places a centrepiece: a lone ancient giant; a
  fallen giant with saplings; a ring of standing stones or a lone mossy stone (from the rock formation kit); a
  mushroom ring (where the archive has mushrooms); a flower glade (the floor layer flowers it); in haunted woods a ring
  of snags and bones. Glades never sit on roads, places or water.
- **Off-limits**: everything Real Forests already refuses (location rects with clearance, POIs, paths, beaches,
  non-ground tiles), plus bare rock, World of Daggerfall footprints and rock formations (`insideRocks`, as today),
  gates (as today), the road verge (`vergeClear`, as today, now with the tree's scale), and a `waterOf` hook that
  defaults to the tile water test and later takes the sibling's `riverWaterAt` and pass lanes.
- **Scale reaches gameplay**: the flat carries `ts`; Low Poly Trees, the billboard batch, colliders and cover all use it
  (a giant's trunk collides as a giant's). `ts` is world data, so the online invariant holds.
- **Budget**: on average, flats per wooded pixel stay within +20% of today's; giants and the understory are paid for by
  thinner crests and slopes.

### Part 2: The forest floor

- **Ground**: a canopy mask per pixel (a small R8 texture built from the placed trees, blurred, like a shade map) is
  read by the near terrain programs (`TERRAIN_FS`, `EL_TERRAIN_FS`, through a new `forestFloorGlsl.js` called beside
  `rockPaint`): under canopy the ground darkens and shifts toward a per-climate litter colour (brown leaf litter,
  needle duff, black haunted soil, green moss in rainforest and swamp). Rock paint wins over it on steep ground.
- **Floor carpet**: a second floor host paired with the meadow (generalising `jungleFloorHost.pair` to several
  partners). Under canopy it claims points from the meadow and draws ferns, low shrubs, leaf litter, moss tufts and
  mushrooms: the climate archive's own small pictures where they fit, plus generated pixel sprites for litter, moss
  and mushrooms. Density follows the canopy mask, highest at the edge mantle and in gaps, thinner in deep shade.
  It obeys the same keeps as grass (rock, roads, water, snow).

### Part 3: Deadfall kit (`src/world/forest/deadfallMesh.js`)

Generated low-poly meshes in the style of the rock formations (built off the main thread, joined to the pixel's static
batch, a coarse solid for colliders):

- **Fallen giant**: a long tapering trunk (12 to 25 m), broken branch stubs, a torn upturned **root plate** with soil
  and dangling roots at one end, lying along the slope; moss on the top side.
- **Fallen trunk**: shorter, no root plate, broken ends.
- **Snag stub and broken stump** where the flats lack a fitting one.

Generated bark, end-grain, root and soil textures (in `deadfallArt.js`), per climate tint (pale birch-like in
woodlands, dark wet in swamp, grey bleached in haunted, mossy green in rainforest). Placed by Part 1's law: near
giants, in gaps, on slopes lying downhill. Each piece's colliders are low enough to step or jump over except root
plates; none within the road verge, passes or river lanes, so journeys never meet one.

### Part 4: Presets and budgets

- Placement never reads a preset. Drawing does: the floor carpet scales with the existing `grass` preset row; deadfall
  pieces always draw (they collide), but their small detail (branch stubs, dangling roots) thins on Low.
- Frame budget on a mid-range PC with the default preset: within 1.5 ms of today in the densest wood, measured with
  the frame meter (`meterFor`) at the probe spots.

## Climates

| Climate (archive) | Its wood |
|---|---|
| Woodlands (504) | Broadleaf hearts in valleys, conifer patches on crests and north slopes, giants in low ground, logs and stumps, brown leaf litter, ferns, foxgloves in glades. |
| Mountain woods (506) | Conifers dominate, broadleaf in valley bottoms, crests thin to snags, mossy stones, needle duff. |
| Haunted woodlands (508) | Fewer leaves: twisted and dead trees, many snags and logs, mushrooms, bone glades, black soil. |
| Swamp (502) | Trees on higher hummocks, wet low ground open with reeds and shrubs, dark wet floor, rotting logs. |
| Rainforest (500), Subtropical (501) | Dense, layered: tall crowns over palms and broadleaf saplings, green mossy floor, ferns. |
| Mountain (510) | Thin conifer woods with snags and scree, lots of open ground. |

## Calls made by the designer (open to the owner)

- Reusing Low Poly Trees and the classic records instead of generating new tree models: keeps impostors, seasons,
  Logging and cover working, and the trees stay recognisably Daggerfall's.
- Giants up to 2.5 times a model's size: the biggest crowns (about 9 m) become 20 m-plus trees.
- Glades are about one in eight deep-wood cells: rare enough to feel found.
- Bantha jungle unchanged.
- The checkered blue and green trunks seen in the before pictures are a Low Poly Trees atlas fault; fixed here if it is
  small, otherwise noted as a follow-up.

## Left to the builder

Exact numbers (densities, radii, colour tints), the hollowness ring and lattice, the role table's record lists, mesh
polygon counts, the canopy mask's resolution and blur, the floor carpet's plant list, and tests: node tests for
determinism (seams, same output twice, switch-off equals today), keep-outs (roads, places, rock, water) and the
per-pixel flat budget; the probe's before and after pictures in all climates.
