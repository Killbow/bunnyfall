# Wild Lands, Part 2: cliffs, rivers and waterfalls

Design, 2026-12-05. Status: draft for the owner's approval. Follows `2026-12-04-wild-lands-terrain-design.md`
(Part 1, rock paint and erosion, is built on `claude/trusting-thompson-nkv9ge`); this design covers that document's
Part 2 (land shapes) and Part 3 (rock formations on the land), and adds rivers, which it did not have.

## Intent and the why

The owner: "I want the cliffs, I want the pretty spaces." And: "I'd like to have real rivers and waterfalls in the world
map, that sounds fun to go around and explore, maybe with a boat, but right now rivers don't exist."

The group rides between towns and sees nothing worth stopping for. This pass gives the land places to go: cliff bands
to climb through, canyons to ride down, rivers to follow up into the mountains by boat and then on foot, waterfalls to
find. The owner refused a cheap version ("don't take cheap excuses, I'm sure you can make it work"): river water sits
at its own height in the hills, and boats ride it.

## What is there today

- **Ground**: `src/world/landforms.js` shapes hills per climate; `src/world/erosionField.js` adds the baked stream-power
  carving (`tools/bakeErosion.mjs`, 25.6 m cells, slopes capped at about 58 degrees by a slump pass). The ground is a
  heightfield sampled every 6.4 m (128 per map pixel of 819.2 m); one height unit is about 1.25 m. Walk limit 70 degrees
  (`player/motor.js SLOPE_LIMIT_DEG`). `GROUND_LAW` is 2 (`src/net/wire.js:483`).
- **Rivers today**: Hazelnut's Basic Roads (`vendor/roads-hazelnut/`) has river (973 map pixels) and stream (2203)
  compass masks. With `RiversAndStreams` (forced on online) they cut a shallow ditch (`LANDFORM_DIALS.river/stream`,
  valley carve) and paint water tiles on the ground (`roadPainter.js`). The tile water sheet is drawn on the terrain
  mesh (`waterSheetOf`), so these "rivers" are painted ground: no depth, no swimming, no boats. Roads cross them as
  causeways, tracks as fords. They are drawn on the travel map (`ui/inkMap.js`).
- **Water**: one sea level. Boats (Come Sail Away, `src/systems/naval/comeSailAway.js`) float on `WATER_LEVEL` (34, or
  100 with World of Daggerfall terrain) and read water by tile index. Exterior swimming (`exteriorSwimming`,
  `scenes/exterior.js`, `scenes/frame/motorFrame.js`) reads the tile index and the ocean height. Deep Waters carves the
  sea floor (`deepWaters*.js`). `src/world/ketch/` is the sky-ship dungeon, not a boat.
- **Journeys**: `travelSteer.js` / `travelAutopilot.js` steer around colliders with feelers, a 200 m detour budget, a
  headway budget and a grind check that stops a journey with "stuck". Raid waves follow a guide along a trail
  (`worldEvents/raidMuster.js`); wilderness enemies use `src/ai/`.
- **Rock models**: generated formations (`rockFormationMesh.js`, `rockFormationArt.js`) replace World of Daggerfall's
  pyramid rocks only, at WoD sites.

## Goals

1. Cliffs: the land has real walls and the routes up them. Mountains are cliff bands and ledges; woods have
   escarpments; the Alik'r has stepped canyons; the haunted woods have crags and sinkholes; high coasts have sea cliffs.
2. Rivers: a network across the bay from mountain streams to wide lower rivers and mouths, in real valleys, with water
   at its own height that you can wade, swim and boat on.
3. Waterfalls where rivers drop over cliff bands, with pools at their feet.
4. Rock models across the land (crags, slabs, tors, boulder fields, hoodoos, shards, sea stacks), not only at WoD sites.
5. The horizon, the Land View, the travel map and the world map show the cliffs and rivers.
6. The land always leaves a way through; nothing that travels stalls.

## Non-goals

- Climbing, ropes, gliding, new movement.
- Ground overhangs or caves in the heightfield (overhangs only from models). The cave behind a waterfall is not built.
- Rivers moving or flooding over time; seasons freezing rivers (a later idea).
- New boat types or river trade. Fishing in rivers is not added here.
- Changing Hazelnut's roads and tracks.

## Anti-goals (a failure even if it works)

- Players seeing different land or different water. Every shape, river, fall and rock is a pure function of world data
  and baked files that all clients share.
- Towns, roads, dungeon doors, WoD sites, saved homes or placed records cut, flooded, buried or blocked.
- A journey, an enemy or a raid wave stuck against a wall or in a river.
- A boat floating in the air, sinking through a river, or sailing up a waterfall.
- A frame-rate loss a mid-range PC notices in the mountains at the default preset.
- Water that looks like painted ground.

## Decided by the owner

- **Rivers come from both sources** (chosen over upgrading Hazelnut's alone and over the bake's alone): Hazelnut's
  rivers and streams are burned into the erosion bake as rivers that must exist; the bake carves their valleys and grows
  the rest of the network from its own drainage. Every river follows real valleys.
- **Real water at its own height**: rivers have a water surface above sea level that steps down along their course;
  wading, swimming and boats use it. No shortcut that keeps one sea level.
- **Boats ride rivers.** A waterfall stops a boat: you land at the pool and go on foot.
- **Cliff scale**: the owner asked for a sensible choice and was shown this one (below, "Cliffs").
- **Bridges along the roads** ("bridges along the roads sound fun"): every road and track that crosses a river or great
  river gets a real bridge model, and routes cross rivers by bridges. Streams are forded.
- **Lakes** ("lakes are nice"): closed hollows can hold real lakes with a flat surface of their own height (mountain
  tarns, haunted sinkhole pools, Alik'r oases), a few per region, swum and boated like rivers.
- **The land always leaves a way through** (from the first design, still binding): every wall has gaps or ramps under
  the walk limit at a guaranteed spacing; canyons and sinkholes have ramps; journeys, wilderness enemies and raid waves
  gain local steering to the nearest gap; a probe proves nothing stalls.
- **Target machines**: mid-range to high-range PCs.

## The designer's calls (shown to the owner, open to correction)

- **River sizes**, three classes from drainage area:
  - **Stream**: 2 to 6 m wide, knee to waist deep, wadeable, no boats. High valleys and small side valleys.
  - **River**: 10 to 30 m wide, 2 to 3 m deep. Rowboats and the Large Boat.
  - **Great river**: 40 to 120 m wide, 4 m and deeper. Any hull whose draft fits. A few per region, widening into a
    mouth that joins the sea at sea level so ships sail straight in.
- **Boats above falls**: a packed boat (Come Sail Away already packs and places boats) can be placed again on a river
  above the falls, so a long river is a chain of reaches. Big ships stay below their first fall.
- **Rivers flow**: a current pushes boats and swimmers downstream, stronger in narrow and steep reaches; rowing
  upstream is slower, never impossible below a fall.
- **Crossing without a road** (the designer's reading of the owner's answer): horses swim rivers (slower; carts and
  wagons cannot). Along rivers and great rivers there is a crossing at least every 2 to 3 km: a road or track bridge,
  or, where no road comes near, a ford (rivers) or a lone footbridge (great rivers, high-arched like the others). Journeys
  with a cart route to the nearest bridge; ridden journeys may swim a river but use a bridge for a great river.
- **Towns and rivers**: a river bends around a town footprint and runs beside it, never through it (forced Hazelnut
  channels yield to town rects in the bake).
- **Packing boats**: Come Sail Away's existing pack rule decides which boats can be carried; a boat may be placed on any
  river or lake water deeper than its draft.
- **Great-river bridges** are high arches whose central span clears every hull's mast, so ships sail from the mouth up
  to the first fall; fords never cross great rivers.
- **Pacing**: after the cliff spike and after the fall count the owner gets pictures and the work goes on; the full
  rebake starts unless the owner says stop.
- **Rivers on the maps**: the travel map and the world map draw the network (great rivers thick, rivers thin, streams
  at close zoom), replacing Hazelnut's river and stream lines.
- **Hazelnut's painted rivers are replaced**: when the new rivers are on, the `RiversAndStreams` ditch and paint are
  not drawn; the network carries Hazelnut's courses instead.

## Approaches considered

For where rivers come from (the owner picked the third):

1. **Upgrade Hazelnut's rivers** with real water. Their courses and road crossings exist, but they run in straight 800 m
   steps on the map grid, ignore the carved valleys, and would cross ridges and never fall over a cliff naturally.
2. **New rivers from the bake's drainage alone.** Best look, but towns lose the rivers they sit beside today.
3. **Both (chosen):** Hazelnut's courses are forced channels in the bake; the network is the bake's drainage.

For how river water is drawn and felt (one sensible way, the designer's): a **river surface layer** of its own, laid
along the network at a stored water height, read by rendering, swimming and boats through one function. Rejected:
extending the tile water sheet (it is tied to the terrain mesh and one sea level, 6.4 m tiles, no height of its own),
and drawing rivers as painted ground (what exists, and what the owner called no rivers at all).

## The design

### Cliffs (runtime ground shapes, `GROUND_LAW` 3)

Cliffs are made at runtime in the ground function (sharper than the 25.6 m bake can hold), as terms in a new module
(`src/world/cliffForms.js` or similar) called from `landforms.js` after the erosion is added and before roads ease and
towns pull, so towns, roads and doors keep their ground by the existing rules. Each term is mean-corrected per climate
(`LAND_NORMS` re-measured) and follows the determinism law (`cosPi`, `sinPi`, `expNeg`, `cellHash`, `perlinNoise`,
products; no `Math.cos/sin/exp/pow`, no `**`).

| Land | Shape | Scale |
|---|---|---|
| Mountain (Wrothgarian, Dragontail) | Terrace bands: soft quantisation of height into walls and ledges, band height and ledge depth warped by noise; cirques under peaks; crest crags from models | Bands 15 to 40 m tall, ledges 30 to 100 m deep; the highest faces under peaks 80 to 120 m |
| Mountain woods, woodlands | Escarpments: long low cliff lines a few km long, every few km | 10 to 25 m tall |
| Desert (Alik'r) | Stepped canyons: flat floors, two or three steps in the walls; some carry rivers (the network decides), the rest are dry | 30 to 60 m deep, floors 50 to 200 m wide |
| Haunted woodlands | Broken crags and sinkholes; some sinkholes hold a dark pool | Crags 5 to 20 m; sinkholes 20 to 60 m across, 10 to 25 m deep |
| Coast | Higher sea cliffs where the land behind is high, inside the existing cliff fade | Up to about 50 m |
| Swamp, rainforest, subtropical | Unchanged apart from tuning | |

A wall is ground steeper than the walk limit. Because samples are 6.4 m apart, the ground alone reads as a steep slope,
not a sheer face; cliff slabs from the rock kit (below) are set into bands so they read as walls. The far ring and the
Land View show the bands from the rebaked horizon (below).

**Passes (the way through).** Every wall has a pass: a gap or ramp whose slope is under the walk limit with margin
(the builder sets the margin; 55 degrees is a sensible target), at most a guaranteed spacing along the wall. One way to
make the guarantee hold for every wall, whatever its shape: suppress the wall-making terms inside **pass lanes**, a
noise-warped lattice of lanes in both directions (spacing S, lane width about 20 to 30 m), so any wall longer than
about S times the square root of two crosses a lane. Target spacing: about 400 m in the mountains, 300 m on
escarpments, 500 m along canyons; every canyon has a ramp at each end, every sinkhole and cirque at least one. Lanes
are a pure function of world position, so every client agrees, and the steering can find them without search. The
builder may choose another construction if it gives the same guarantee and passes the probe. A pass never runs up a
waterfall: rivers and lanes keep apart.

### Rivers (the bake, rebaked)

`tools/bakeErosion.mjs` is extended (its run on this PC took about 2.6 hours; the rebake runs in the background):

1. **Forced channels**: Hazelnut's river and stream masks are drawn as polylines (their compass arms, smoothed) and
   lowered into the starting ground and kept as outlets of lower resistance, so drainage follows them and the carving
   deepens their valleys.
2. **Obstacles**: town footprints (`landformSites`), dungeon doors and WoD sites are kept out of channels: the bake
   routes drainage around them (a raised floor in the sim), so no river is extracted through them.
3. **Cliffs in the bake**: the bake samples the ground with the cliff terms, so drainage meets the bands and the
   extracted rivers know where they fall.
4. **Extraction**: after carving, cells whose drainage area passes a threshold are river cells. They are traced into a
   network of polylines (downstream order, joins), simplified and smoothed, cut where they reach the sea or a lake at
   sea level. Each vertex stores position, class and width (from drainage area), bed height and **water surface
   height**. The surface never rises downstream; where the ground drops faster than a river can slope (a band), the
   network stores a **waterfall** (top, foot, width). Closed hollows the drainage finds (cirques, sinkholes, desert
   basins) become **lakes** where they are big and deep enough, a few per region (the rest are breached so they
   drain): each lake stores its outline and one flat surface height, and its outflow river starts at its rim. Near the sea a river widens into a mouth and its surface eases to
   sea level, so a mouth is part of the sea.
5. **Output**: the network in one small file (for example `public/rivers/rivers.bin`), indexed by erosion tile, read
   by a new `src/world/riverField.js` (same loading pattern as `erosionField.js`). The erosion tiles and
   `public/erosion/horizon.bin` are rebaked with cliffs and channels included.

Waterfalls are counted after the bake; if a region has none or far too many, the threshold and band settings are
tuned before the full rebake (spike on a few tiles first).

### River ground and crossings (runtime)

- The ground under a river is carved at runtime from the network at 6.4 m: a channel profile (flat bed, banks) under
  the stored water surface, by squared distance to the polyline (deterministic). This replaces Hazelnut's ditch and
  valley carve while the rivers are on.
- **Towns, doors, WoD sites**: untouched (the bake routed around them; the runtime carve is also clipped by town rects
  and door clearances as a guard).
- **Roads and tracks** crossing a river or great river get a **bridge**: the road keeps its bed, the channel passes
  under it, and a generated bridge model (stone arches on roads, timber on tracks, high arches with a mast-clearing span
  on great rivers) with colliders carries the way. Across **streams**, roads get a small bridge and tracks a ford.
  Extra crossings keep the 2 to 3 km spacing where no road comes near. Every crossing is a pure function of the
  networks. The bridge kit is its own module (`src/world/bridgeKit.js` or similar).
- **Pass lanes and rivers**: a river may run along a lane; it does not close it (banks stay walkable, fords where a lane
  must cross).

### River water (runtime)

- **One query**: `riverWaterAt(x, z)` returns the river's or lake's water surface height, depth and flow vector (zero
  on lakes) at a point, or nothing. Lakes are drawn as flat sheets with the same shader. The sea keeps its level. A shared `waterTopAt(x, z)` answers the higher of sea and river and is what boats,
  swimming and the camera read.
- **Drawing**: per streamed map pixel, a ribbon mesh along each river reach at its water height, with a flowing water
  shader (the look of `render/waterSurface.js`: reflections, ripples, wake, fog, every terrain lane's lighting and
  weather), flow-aligned scrolling, foam at banks and rocks, darker in deep reaches. Built in the pixel's build (a new
  module wired into `pixelBuild.js` by a line). Mouths blend into the sea sheet without a seam.
- **Waterfalls**: a curtain mesh from top to foot with falling-water texture, foam and mist at the foot, a carved plunge
  pool deep enough to swim, spray particles, and a roar sound with distance (`src/audio/`). Big falls are visible from
  the Land View.
- **Swimming and wading**: exterior swimming reads `waterTopAt`; streams are wadeable (no swim under about 1 m), rivers
  are swum, with the current carrying the swimmer. Breath and fatigue as today.
- **Boats**: Come Sail Away reads `waterTopAt` and the flow instead of `WATER_LEVEL` and tile indices where a river is
  present; placing a boat works on river water deep enough for its draft; a boat cannot pass a fall (it stops at the
  lip from above, at the pool from below) or enter water shallower than its draft. Online peer boats follow the same
  rule (positions already travel on the wire). Lost-boat recovery uses the river surface.
- **The far ring**: great rivers and rivers are drawn as water in the far ring from the network (a coarse ribbon or a
  mask), so a river valley on the horizon shows its water.

### Rock models across the land

The formation kit (`rockFormationMesh.js`) becomes a reusable module (the landmarks session will reuse it), with
placement in a new module, a pure function of (world salt, cell, ground samples, climate):

- **Crest crags and spires** on ridges and peaks; **cliff slabs** set into terrace bands and escarpments so walls read
  sheer; **tors** on woodland knobs; **boulder fields and scree heaps** at the feet of walls; **hoodoos** in canyons;
  **black shards** in haunted crag land; **sea stacks** off high coasts; **rocks in rivers** above and below falls.
- Never on pass lanes, roads, tracks, river channels (except river rocks, which leave a boat lane), crossings, town
  rects, location footprints, dungeon doors, WoD sites. Registers footprints so nature flats do not grow inside rocks;
  colliders through `late.add`; instanced, with far impostors; draw distance and small-scatter density scale with the
  graphics preset, placement and colliders do not.

### The way through, for things that travel

- **Steering to passes**: a shared helper (`passToward(x, z, heading)` or similar) answers where the nearest pass across
  the wall ahead is, from the lane lattice, without search. Automatic journeys (`travelSteer.js`), wilderness enemies
  (`src/ai/`) and raid waves (`raidMuster.js` guides) keep their current routes and, when blocked by a wall, follow the
  wall to that pass and carry on. Rivers: journeys ford streams, swim or take a bridge across rivers, and treat great
  rivers like the sea (route along the bank to a bridge or a ford).
- **The journey probe** (a node or browser probe under `tools/`): drives automatic journeys over the worst ground
  (Wrothgarian bands, Alik'r canyons, haunted sinkholes, escarpments, river crossings) and fails if any stalls, slides
  or reaches the "stuck" or "blocked" stop.

### Switches, wire and saves

- Cliffs are part of `landforms` (on, forced online). Rivers are a new feature row (`rivers`, forced online, since they
  change the ground); when on, Hazelnut's `RiversAndStreams` ditch and paint are off. Rock models across the land join
  `rock-formations`.
- `GROUND_LAW` 3 and a new `RELAY_VERSION`; the relay holds online players to the same law.
- Saved records keep standing through `landformLiftWorld.js`. Camps and placed things left in the wilds may now be on a
  wall or in a river: the changelog tells players to check them. No mover is built.

## Constraints (from the code)

- The determinism law and the knee, `LANDFORM_FLOOR`, coast ease, sea cliff fade, town pulls, road bank hold and road
  easing of the first design all hold. Seams: a sample on a pixel seam is the same number from both sides, rivers
  included.
- Host files do not grow (`tools/worldBudgetCheck.mjs`): new modules wired by a line into `pixelBuild.js`,
  `scenes/world.js`, `render/renderer.js`, `comeSailAway.js`.
- Shader changes reach every terrain lane (classic, EL, classic shadows, clip and snow variants, LOD grid, far ring).
- The other Wild Lands sessions (forests, landmarks) branch from the same base; this one owns the ground
  (`landforms.js`, `erosionField.js`, `bakeErosion.mjs`, `GROUND_LAW`). Forests read slope and river channels to keep
  trees off them through public functions, not by changing heights.
- Windows notes: the full `npm run check` belongs on the owner's Linux box; the bake runs in the background.

## Build order (each step judged in screenshots before the next)

1. Cliff shapes and pass lanes at runtime, with a spike on a few tiles and screenshots.
2. The bake: forced channels, obstacles, cliffs, extraction; spike on a few tiles, count falls; then the full rebake.
3. River ground, water ribbons, lakes, waterfalls, swimming.
4. Boats on rivers.
5. Crossings: bridges and fords.
6. Rock models across the land.
7. Steering to passes and the journey probe.
8. Maps, far ring and Land View.
9. Tests, codex cards, changelog, before and after pictures.

## Done looks like

- Built on `claude/wild-cliffs-rivers-67fd8b`, committed and pushed; no PR unless the owner asks; never merged to main.
- `GROUND_LAW` and `RELAY_VERSION` bumped; erosion tiles, `horizon.bin` and the river network rebaked.
- Before and after pictures from `tools/wildLandsShots.mjs`; spots added to `tools/wildLandsSpots.json` for cliffs,
  canyons, sinkholes, rivers, mouths and waterfalls.
- Node tests: determinism (seams equal, rivers equal from both sides), towns, roads and doors unchanged, every wall
  within its pass spacing, river surfaces never rising downstream, mouths at sea level, a crossing within the spacing along every river, lakes flat. The journey probe passes.
- Codex cards (at most 250 words each) for cliffs and passes, the river network and bake, river water and boats,
  crossings, and rocks across the land. `CHANGELOG.md` lines, one telling players to check camps left in the wilds.

## Left to the builder

- Exact band heights, noise scales, lane spacing and width within the targets above, tuned against screenshots.
- The drainage threshold per class, smoothing, the file format of the network, how mouths blend.
- The water shader details, waterfall art, sound choice, far-ring drawing method.
- Bridge and ford models and how they join the road painter.
- Per-part frame budgets, ribbon resolution, impostor distances.
- The probe's shape and its list of routes.
