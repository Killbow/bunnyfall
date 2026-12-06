# Wild Lands Part 4: Landmarks

Design, 2026-12-05. Status: draft for the owner's approval. Replaces the short "Part 4: Landmarks" section of
`2026-12-04-wild-lands-terrain-design.md`, which the owner revised in conversation.

## Intent and the why

The Iliac Bay's open land reads as one procedural texture between cities. The owner's group rides town to town at x100
and sees nothing worth stopping for. Landmarks break that up: every so often something on the horizon is strange enough
that a player turns off the road for it, **with no quest marker and no reward needed**. They also give each region its
own face, so the skyline tells you whether you are in Hammerfell, Wrothgar or the Breton heartland.

The owner's list of candidates (natural wonders, historical sites, ancient ruins, architecture, real Elder Scrolls
places and original lore-friendly ones) is the source. The first build is a wave of the ones that stand on the land as
it is. Later waves add the ones that need other Wild Lands work or more than a sight.

## Goals

1. A handful of huge, unique, named landmarks in the Iliac Bay, each one recognisable from kilometres away.
2. Seen at full range: in the Land View and travel view (as dungeons are) and on foot or horseback past the streamed
   pixels, so they rise on the horizon.
3. Reaching one shows its name once and puts a mark on that character's map.
4. At each: a resting spot (a fire and somewhere to sit and look out), and a change with time or weather where it suits
   the landmark (the Beacon's flame at night, ravens circling the Crown).
5. Every player sees the same landmarks in the same places.

## Non-goals (this build)

- Journals, gathering materials, native wildlife, hidden treasure, secret entrances, folklore encounters. These come
  later, landmark by landmark, and the mark list is their seed (the later exploration journal).
- Landmarks that need carved ground, rivers or waterfalls (cliffs-and-rivers session) or forest work (forests session).
- Changes to ground heights. Landmarks sit on whatever ground the samplers give.

## Anti-goals (a failure even if it works)

- **A counter or reward bar**: no "7/30 found", no achievement score. The owner chose marks on the map only.
- A landmark that blocks a road, closes a pass, buries a dungeon door, sits in a town or on a World of Daggerfall site,
  or stands in water.
- Players seeing different landmarks or different shapes.
- A frame-rate loss a mid-range PC notices, at the landmark or seeing it from afar.
- Looking like scaled-up classic models (the "pebble pyramids" just replaced).

## Approaches considered

1. **Every landmark generated in code from a shared kit (chosen by the owner: "use generated 3D models in code").** Each
   landmark is a small generator module; meshes are built off-thread like rock formations; a shared kit gives rock
   blocks in each climate's stone (`rockFormationMesh.js`, relief from `rockFormationArt.js`) plus carving tools.
2. Assemble from Daggerfall's own models, as World of Daggerfall does: cheap, but small repetitive pieces scaled up read
   as the pyramids just replaced. Rejected against the owner's "look over classic look".
3. Sculpted model files from an outside tool: best detail, no pipeline here, every change a round trip. Kept only as a
   later option for one hero piece if a generated one disappoints.

## The first wave

Ten built landmarks, five existing places named as landmarks, and natural wonders by hash.

### Built (new generated models)

| Landmark | Region | What stands there |
|---|---|---|
| The Sword of the First Ansei | Alik'r Desert | A colossal stone sword (~120 m) driven into a sandstone base, cracked, a ring of small shrines at its foot. |
| The Bones of the Sand Leviathan | Kozanset | A spine and ribs half sunk in sand, ~300 m long; a skull you can walk into. |
| The Giants of Ilessan | Ilessan Hills | A scatter of 7 to 11 standing stones shaped like hunched petrified figures, 20 to 45 m, across a hillside. |
| The Gates of the Mountain Father | Wrothgarian Mountains | Two Orcish statues (~80 m) flanking a road through a pass; the road runs between them. |
| The Bridge of Kings | Daggerfall or Wayrest (the builder picks the better valley) | A broken monumental Breton bridge across a valley, statues of kings on its piers; one span fallen. |
| The Raven's Crown | Dwynnen | A ruined hilltop fortress, shattered walls and a split keep; ravens circle it by day. |
| The Eternal Beacon | Daggerfall (a western headland at the Bay's mouth) | A tall lighthouse tower on a headland; its flame burns at night and in storms, seen across the water. |
| The Black Glass Fields | Dak'fron or Alik'r (the builder picks) | A field of jagged obsidian shards, glossy black, some taller than a house; glints in sun. |
| The Stargazer's Observatory | Bergama | A ruined Redguard observatory on a plateau: a broken dome, a great stone ring and sighting pillars. |
| The Graveyard of Sails | Ayasofya or Dak'fron (an inland basin) | Ancient ship hulls stranded in a dry basin, tilted and broken, masts like dead trees. |

### Named only (they exist already)

Privateer's Hold (WoD site), Scourg Barrow, Orsinium, the Adamantine Tower (Isle of Balfiera) and the Ruins of
Cromwark. These get the landmark name and the reach-and-mark, and once marked a glyph and name on the map and in the
Land View. No model is built or moved at them and siting does not run for them: each row points at the existing place
(its location or site, found by name in the map data or, for Cromwark, Bunnyfall's own Cromwark table), and the reach
radius is measured from that place's centre. *(Designer's call: "presence" means a label, not a new far model.)*

### Natural wonders (by hash, filling gaps)

An arch you can ride through, a split peak, a lone monolith, a balanced rock and a sea-stack ring: at most one or two
per region, only in regions with no built landmark within a set distance, named in the region's voice from word lists
(e.g. "the Weeping Spire"). Each built from the rock kit in the region's stone. (A petrified forest waits for the forests
session.)

### Later waves (recorded, not built now)

Needing cliffs and rivers: the Weeping Chapel of Menevia, the Emerald Eye of Satakalaam, the Drowned Cathedral, the
Daggerfall Bluffs, the Lainlyn Cliffs, a canyon gate, a crater-lake rim. Needing forests: the Beldama Wyrd Tree, the
Silverwood Grove, a petrified forest. Bigger sites with more than a sight: the Aqueducts of Wayrest, the Glenumbra
Moors battlefield, the Lost City of the Na-Totambu, the Motalion Necropolis, the Paragon's Remembrance, Old Orsinium,
the Battlefields of Betony, the Great Dunes. Then the extras per landmark (journals, gathering, encounters, secrets).

## How it works

### Data and placement

- One table, `src/world/landmarks/landmarkTable.js`: each landmark has an id, its name, its region, an anchor (a map
  pixel chosen by hand from the region, near a road so it is seen from travel), its generator, its footprint radius,
  and its "frames a road" flag.
- **Siting is a pure function of world data**: starting at the anchor, a fixed spiral over nearby pixels and positions
  inside each takes the first spot that passes every test. The result is cached per session; every client computes the
  same spot. Tests:
  - not in a town or location rect (incl. dungeons) and their margins; no dungeon door within a margin; not on a
    pixel holding a hash-spawned dungeon or a mine site (both pure functions the client already computes);
  - no World of Daggerfall site footprint overlapping;
  - no road or track within the footprint plus a margin (`roadClearance.js`), except for road-framing landmarks;
  - not on water by the game's water tests, and (for coastal ones like the Beacon and sea stacks) on land beside it;
  - ground slope under the footprint within a limit per landmark.
- **Road-framing** landmarks (the Gates, and the Bridge if it spans a road) take a spot *on* a road: the road's line
  must pass through the gap between the solids with at least the road's width plus a margin clear on each side. The
  solids never touch the road; the gap is the way through.
- Natural wonders are picked per region by a hash of (world salt, region): a few candidate pixels tested the same way.
- No landmark is placed in the classic/unshaped world: the feature switch off means no landmarks at all.
- **Client-only** *(designer's call)*: the relay does not learn where landmarks are. Siting avoids the relay's own
  hash-placed things (above); an overworld foe that spawns at a landmark stands on its solid or the ground as foes do on
  rock formations today. If playtesting shows foes trapped inside landmarks, a pure siting core can move to a shared
  module the relay reads later.
- **The Bridge of Kings spans today's ground** *(designer's call)*: Part 1's erosion already carved valleys. Its siting
  looks for a valley cross-section near its anchor deep enough to read as a bridge, and the generator fits span count,
  span length and pier heights to the measured profile; one span is fallen, so a ruin forgives a mismatch. If no
  valley near the anchor qualifies, it moves to the later wave rather than standing on flat ground.

### Models

- One generator per landmark under `src/world/landmarks/` (e.g. `sword.js`, `leviathan.js`), built off-thread in the
  rock formation workers' style, deterministic from (landmark id, site, stone).
- A shared kit (`landmarkKit.js`): the rock blocks from `rockFormationMesh.js` (convex hulls of jittered points), plus
  carving tools: lathe (rings, columns, domes, the Beacon tower), extrude (a sword's profile, walls, arches, bridge
  spans), a crude figure builder (hunched, weathered, blocky humanoids from blocks for the Giants, the Gates and the
  Bridge's kings), ribs and vertebrae (tapered bent tubes), shard (thin sharp hulls for black glass), and a hull shape
  for the ships (or the repo's galleon and carrack meshes, broken and tilted, if they read better).
- Surfaces use the rock formation art (stone walls and tops with relief and parallax) in the landmark's stone; carved
  and built pieces get dressed-stone and weathered variants; the black glass, bone, wood and flame get their own small
  generated textures in the same style.
- Each landmark has **two levels**: the full model near (draw and collide) and a coarse one (a few hundred triangles,
  same silhouette) for far drawing.
- Collision is a coarse solid, as rock formations do. Climbing follows the 70-degree rule; no special climbing.
- Seating: like `formationAt`, a landmark's base reaches the lowest ground under its footprint so nothing floats.

### Drawing

- **Near**: when a landmark's pixel is built, its full model joins that pixel's static batch and colliders (one wired
  line in `pixelBuild.js`), and registers a footprint so nature flats and grass stay out (as `rockFootprint` does).
- **Far, on foot and horseback**: a landmark module draws the coarse model for every landmark within its view range
  (default the far ring's reach; the graphics presets scale it), seated on the far ground, fading in at the edge, and
  hands over to the near model when the pixel builds.
- **Land View and travel view**: drawn like dungeon models (`travelViewDungeonModels.js`), its own module, at the
  travel view's full range (`TV_FAR_RANGE`), seated through `tvGroundAt`.

### Reaching one

- Within a reach radius of the landmark's centre (scaled to its size; on foot, riding, or in travel view at x100, as the
  travel view's "You have found ..." for dungeons does), the first time for this character: its name shows once in the
  HUD in the style of a region-entry message (e.g. "The Sword of the First Ansei"), and it is marked.
- Marks are saved per character through `registerModSaveData` (vendor `Landmarks`, `{ [id]: day }`), like
  `gatheredLog.js`. No server route.
- A marked landmark shows its glyph and name on the world map and in the Land View; unmarked ones are visible in 3D
  but carry no label. There is no count anywhere.

### At the landmark

- **Resting spot**: a flat clearing at the best lookout inside the footprint margin: a fire-ring (lit flame, warmth
  light) and a few stone seats you can sit on (the chair-seat path). Rest works there as anywhere in the wild.
- **Moods with time and weather**: the Beacon's flame (emissive and a point light) lit from dusk to dawn and in storms,
  visible at range; ravens circling the Crown by day (generated bird billboards); a glint on the black glass in sun;
  others where the builder finds a cheap, clear one. Each is optional per landmark.

### Switch

A feature row `landmarks` (group world, enhanced, initial on, online-forced so the land is the same for everyone),
reader `landmarksOn` next to `rockPaintOn` in `src/scenes/shared.js`. Off: no landmarks drawn, placed, or marked
(marks already saved are kept).

### Host wiring

New code lives in `src/world/landmarks/` and `src/travel/travelViewLandmarks.js`. Host files (`pixelBuild.js`,
`world.js`, `renderer.js`, `travelViewWorld.js`) gain a line or two each, so this merges cleanly with the cliffs and
forests branches. `node tools/worldBudgetCheck.mjs` stays green.

## Constraints

- Determinism: siting reads only world data (maps, roads, locations, WoD picks, water tests, ground samplers); landmark
  maths in siting uses the shaper's safe functions where it feeds positions. Meshes are seeded, no `Math.random`.
- Ground heights are the cliffs session's. Landmarks only read the samplers. If that work reshapes ground under a site,
  siting re-runs on the new ground and the landmark re-seats; anchors may need a nudge after the merge.
- Kinds are data plus a generator, so the later waves (canyon gate, waterfall chapel) slot in after the cliffs and
  forests merges.
- **Built before the cliffs merge, on today's ground** *(designer's call)*: the three branches are independent. Siting
  is a function of the ground, so it re-runs on merged ground by itself; the siting test ("every landmark finds a
  clear site") is the merge gate, re-run on the merged branch, and anchors are nudged there if it fails.
- Budgets for a mid-range PC: a landmark near costs no more than a dense formation pixel; the far pass draws at most a
  dozen coarse models.

## Testing and proof

- Node tests: siting is deterministic (same spot twice, independent of the order pixels load), every first-wave
  landmark finds a site, no site overlaps a road (except framing gaps), town, location, dungeon door, WoD footprint or
  water; road-framing gaps are at least the required width; generators give the same bytes twice.
- Screenshot probe: landmark spots in `tools/wildLandsSpots.json`, near and from the travel view, sent to the owner.
- Codex cards (`<= 250` words) for landmarks and their siting; a `CHANGELOG.md` line.

## What is left to the builder

- Anchors per landmark (chosen on the map, near a road, in good ground), reach radii, footprint margins, view range.
- Exact shapes, sizes and polygon counts per generator; which textures each piece wears.
- The natural wonders' word lists and their exact density.
- Which moods each landmark gets beyond the Beacon and the ravens.
- Where the coarse-model far pass hooks into the renderer.
