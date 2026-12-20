# Wild Lands: terrain that makes you want to explore

Design, 2026-12-04. Status: draft for the owner's approval.

## Intent and the why

The owner's group uses the Iliac Bay's open land only as a corridor: they ride town to town at x100 and see nothing
worth stopping for. Their words: "just flat boring forests and mountains that look just like boulders". The reference
is Crimson Desert's philosophy, not its graphics: silhouettes, elevation and distant landmarks pull you off the road,
and the journey becomes part of the game. The owner asked to "go wild" with it and handed over the how: generate
models and textures, keep the retro look.

This document is the **first of several projects** (see "Later projects"). It covers the land itself: mountains and
rock. Forests come next, as their own design.

## What is there today (why mountains read as boulders)

- `src/world/landforms.js` (Landforms, on by default, forced on online) already lifts mountains with `ridged` hills and
  sharp peaks (`mountain` peaks `{cell:360, high:320}`). Shapes are smooth curves sampled on a 128-tile grid per map
  pixel (about 6.4 m between samples; stride 4 for pixels three or more away).
- The ground's **colour ignores slope**: tiles are dirt, grass or stone picked by Perlin weights
  (`terrainTiles.js tileDataAt`), height only matters at water and beach. A 300 m peak is grass to the top. Snow
  (`render/snowCoverGlsl.js`) is height-only, explicitly with no slope term.
- The terrain fragment shaders (`renderer.js TERRAIN_FS`, `enhancedLighting.js EL_TERRAIN_FS`) already have
  `vNormal` and `vWorldPos`, used only for lighting.
- The **far ring, the Land View and the 3D world map do not run the shaper** (`render/farRing.js` uses
  `reliefByteHeight`, colours by `overworldTint` per map pixel). So the horizon, the very place a landmark should pull
  you from, shows classic lumps.
- Rock objects exist only through World of Daggerfall sites (`pixelBuild.js` 686-710: `rockSeatDrop`,
  `rockFootprint`, colliders via `late.add`). Nature flats skip slopes over 50 degrees (`terrainNature.js`).

## Goals

1. Mountains read as mountains from any distance: bare rock faces, scree, snow caps, banded cliffs, crests.
2. Each climate has its own land: you can tell Wrothgarian from Alik'r from the haunted woods by the ground alone.
3. Rock formations break the smooth heightfield: crags, spires, cliff walls, tors, boulder fields, arches.
4. Rare, named, enormous landmarks that are visible from the Land View and worth riding to.
5. The horizon matches the land: what you see far away is what you find when you get there.

## Non-goals (this project)

- Forest depth, undergrowth, deadfall, regional tree species (next project).
- Discovery sites, the exploration journal, wandering people, a world that changes between visits (later projects).
- Climbing, gliding or new movement. Geography may block you; it does not grant new traversal.
- Caves or overhangs in the ground itself (the ground stays a heightfield; overhangs come only from models).

## Anti-goals (a failure even if it works)

- Modern or photoreal look. Everything stays in Daggerfall's palette and pixel scale (`dfLook`, 64-px textures, low
  poly).
- Players seeing different land. Every shape and every placed rock is a pure function of world position and world data.
- Towns, roads, dungeon doors, World of Daggerfall sites, saved homes and player-placed records moved, buried or blocked.
- A frame-rate loss that a player on a mid-range PC notices. Every heavy piece has a switch and a budget.
- A journey, an enemy or a raid wave stuck against new ground.
- Grinding: landmarks give a name, a mark and a sight, not a points bar.

## Constraints (from the code)

- Ground maths follows the shaper's determinism law: only `cosPi`, `sinPi`, `expNeg`, integer `cellHash`,
  `perlinNoise`, `r * r`; never `Math.cos/sin/exp/pow` or `**`. A sample on a pixel seam is the same number from both
  sides.
- Any change to ground heights bumps `GROUND_LAW` (`src/net/wire.js:483`) and keeps: the knee (heights at or under
  41.5 untouched), `LANDFORM_FLOOR`, the coast ease, the sea cliff fade, town pulls, road bank hold and road easing,
  the valley carve, and each climate's mean height (re-measure `LAND_NORMS` for any changed shape).
- Saved record heights are stored without the lift (`landformLiftWorld.js`); restanding must keep working.
- Walk limit is 70 degrees (`player/motor.js:105`). Steeper ground is a wall.
- Snow has a CPU twin (`snowCoverAt`) that must stay in step with the shader.
- Shader changes go into every terrain lane: classic FS, EL FS, the classic-shadows lane, clip and snow variants, the
  LOD grid, and the far ring's own FS and EL variant.
- Host files do not grow: new modules, wired by a line (`tools/worldBudgetCheck.mjs`). New feature rows in
  `src/mods/features.js`, readers next to `landformsOn` in `src/scenes/shared.js`.
- New rules get a codex card (`<= 250` words), checked by `npm run codex:check`. Players' notable changes get a
  `CHANGELOG.md` line.

## Approaches considered

1. **Reshape and repaint the ground only.** Cheap and global, but a heightfield sampled every 6.4 m cannot make sheer
   walls, spires or arches. Mountains would be better coloured lumps.
2. **Placed rock models only.** Strong silhouettes, but between them the ground stays green domes, and thousands of
   models would be needed to hide that.
3. **Ground first, then models on top, then landmarks (chosen).** The paint fixes every mountain at once; the shape
   pass gives each climate its profile; models add what a heightfield cannot; landmarks give destinations. The owner
   handed over the how; this is the recommendation the owner was shown.

## The design

Four parts, built and shipped in this order, each behind its own switch so it can be judged alone.

### Part 0: a throwaway look first

Before Part 1, a spike: fetch ARENA2, add a probe that warps to chosen map pixels (Wrothgarian peaks, Alik'r, a
haunted wood, a coast, a Dragontail ridge) and screenshots them in the world and in the Land View. Then a rough
slope-paint shader hack, same spots again. The owner sees before/after and confirms the direction. The probe stays (it
is the test bench for every later part); the hack is thrown away.

### Part 1: Rock paint (switch `rock-paint`, enhanced, online-forced)

A material layer in the terrain shader, after `ecotone()` and with snow folded in, driven by the real normal and height:

- **Rock face** where slope passes about 40 degrees, blended in over a few degrees with noise so the edge is ragged.
- **Scree** on the band below rock faces and on moderately steep ground under them.
- **Strata**: on rock faces, horizontal bands keyed to world height (with a slow warp), so cliffs read as layered rock.
- **Snow** gains a slope term: it holds on flats and ledges at height and slides off faces, leaving dark rock streaks.
  `snowCoverAt` gets the same term.
- **Triplanar** sampling on rock and scree so steep faces do not stretch.
- **Per-climate rock**: grey granite (mountain), mossy grey (mountain woods, woodlands), red and ochre sandstone
  (desert), black basalt with a sickly tint (haunted), pale limestone (coasts and rainforest), dark peat stone (swamp).
  Textures are generated in code in Daggerfall's palette through `dfLook`, 64 px, with winter twins.
- **Far ring and Land View**: the far ring gets the same rule from its own normals and a per-climate rock colour, so
  distant peaks show grey crowns and white caps instead of a flat tint.
- **Gameplay follows the paint**: grass carpet and nature flats stay off rock faces (reuse the slope test, tighten for
  rock), and footsteps on rock use the stone sound where a material lookup exists.

### Part 2: Land shapes (switch: part of `landforms`, `GROUND_LAW` bump)

New or sharpened terms in `hillsAt` / `shapeRaw`, each mean-corrected and re-measured in `LAND_NORMS`:

- **Mountain** (Wrothgarian, Dragontail): ridged crests with side spurs from a domain-warped ridged multifractal,
  **terrace bands** (soft quantisation of height into ledges and steps) so faces become cliff bands with shelves,
  **gullies** carved down the fall line, and a few **cirques** (bowl-shaped hollows under peaks).
- **Mountain woods and woodlands**: rolling ridges with **rocky knobs and escarpments**: a long low cliff line every
  few kilometres that a road must find a way around or through.
- **Desert** (Alik'r): mesas and buttes already exist through `rockFrom`; add **canyons** (flat-floored carved
  channels with stepped walls) and **hoodoo fields** (left to Part 3's models).
- **Haunted**: **broken crags** and **sinkholes**: sharp, irregular, unsettling ground.
- **Coast**: higher **sea cliffs** where the land is high (inside the existing cliff fade rules).
- **Swamp, rainforest, subtropical**: unchanged, apart from tuning.
- **Horizon fidelity**: the far ring, the Land View ground and the 3D world map get the shaper's lift at their own
  coarse resolution (a baked or worker-computed low-resolution field), so a ridge on the horizon is the ridge you
  reach. The tolerance and the method are the builder's to choose and measure.

### Part 3: Rock formations (switch `rock-formations`, enhanced, online-forced)

A kit of generated low-poly rock models (via `decorMeshKit.js` / `registerCustomModel`, like `mineRockModel.js`),
coloured with Part 1's per-climate rock textures, each in several seeded variants:

- **Crags and spires** on crests and peaks.
- **Cliff slabs**: tall flat-faced rocks set into terrace bands, so a cliff band reads as a sheer wall.
- **Tors** (stacked rounded blocks) on woodland knobs.
- **Boulder fields and scree heaps** at the foot of faces.
- **Hoodoos and arches** in the desert, **sea stacks** off high coasts, **jagged black shards** in haunted land.

Placement is a pure function of (world salt, world tile or cell, samples): it reads slope, height, a crest/curvature
measure from the samples, and climate. It stays off roads and tracks (`roadVerge.js`), out of town rects and
location footprints, away from dungeon doors and World of Daggerfall sites, and it registers a footprint so nature
flats do not grow inside rocks (as `rockFootprint` does). Colliders through `late.add`. Drawing is instanced, with far
impostors (as Low Poly Trees do) so formations show on the horizon.

### Part 4: Landmarks (switch `landmarks`, online-forced)

Rare, huge, named formations, placed by hash per region so each region has a handful and each is unique in shape:

- Natural: a split peak, a stone arch you can ride through, a lone monolith on a plain, a balanced rock, a canyon
  gate, a ring of sea stacks, a crater lake rim, a petrified forest (stone trunks).
- Ancient (built from the same kit plus simple carved shapes): a fallen colossus, giant weathered faces in a cliff,
  a broken bridge across a canyon, standing-stone circles on a ridge.

Each landmark has a generated name in the region's voice ("the Weeping Spire", "Orsinium's Tooth"). It is drawn in the
Land View at full range like dungeons are (`travelViewDungeonModels.js`), so at x100 you see it rise on the horizon.
Reaching it shows its name once and puts a mark on your map for that character. No reward bar, no counter. The
mark list is the seed of the later exploration journal.

## Calls made in review (the designer's, open to the owner)

- **Camps and placed things on reshaped ground**: they re-stand as today (`landformLiftWorld.js`); placement never
  reads the saved camp list, so the land stays a pure function of world data. Part 2 and Part 3 releases carry a
  changelog line telling players to check wilderness camps. A one-time mover is not built unless the owner asks.
- **Per-player scaling**: placement and collision are identical for everyone; what each player *draws* (formation draw
  distance, far impostors, density of small scree and boulder scatter) scales with the graphics presets
  (`src/platform/graphicsPresets.js`). Online forcing applies to the land and colliders, not to draw detail.
- **Unlisted climates' rock**: the builder maps them to the nearest listed palette.
- **Climbing onto formations**: allowed wherever the motor's 70-degree rule allows; no special climbing.

## Decided by the owner in review

- **The land always leaves a way through** (chosen over journeys riding through walls, and over full route-finding).
  This is a rule on the shapes and the placement, not on travel:
  - Every cliff band, escarpment, canyon wall and terrace has **passes**: gaps or ramps under the 70-degree walk limit
    (with margin) at a guaranteed maximum spacing along the line. Sinkholes and cirques have at least one ramp out.
    Canyons have ramps down at their ends and along their length. The spacing is the builder's to set and test;
    it must be short enough that a local detour finds one.
  - Passes are a pure function of world data like everything else, so every client agrees where they are.
  - Formation placement never closes a pass, a road, a track, or a river crossing, and its density leaves open lanes.
  - An automatic journey (and wilderness enemies and raid waves walking to a town) keeps its current pixel-level
    route and gains **local steering**: when the ground ahead is a wall or a rock, it follows the line to the nearest
    pass and carries on. No new global route search. Journeys must never stall or slide; a probe drives journeys
    across the worst ground (Wrothgarian, Alik'r canyons, haunted crags) to prove it.
  - This limits how dramatic shapes can be: walls are long but never closed. That trade is the owner's choice.
- **Target machines: mid-range to high-range PCs.** Budgets are set for a mid-range PC (a few-years-old discrete GPU)
  holding a smooth frame rate in the mountains with the default preset; low presets thin what is drawn, not the land.

## What is left to the builder

- Exact angles, band widths, noise scales and colours (tuned against the probe's screenshots, approved by the owner
  per part).
- How the far ring gets shaper heights (bake, worker, or coarse sampling) and the tolerance.
- The kit's polygon counts, instancing and impostor details, and per-part frame budgets.
- Where the per-character landmark marks are saved (existing save hooks).
- Landmark density per region and the name generator's word lists.
- Test shape: node tests for determinism (seam equality, knee untouched, town and road flats unchanged, means per
  climate) and the screenshot probe as the visual check.

## Later projects (not this design)

1. Forest depth: undergrowth, deadfall, old giants and saplings, darker floors, clearings with something in them,
   regional species (generalising what the Bantha jungle does).
2. Discovery sites and the exploration journal: camps, wrecks, shrines, caches, hermits, scenes; big ones as shapes in
   the Land View, small ones found on foot.
3. People on the road and a world that changes between visits (server-side conditions, freed places coming back).
4. The atmosphere pass (`?atmo=on`, written but never seen running) finished and switched on.
