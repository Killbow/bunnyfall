# Design notes: World

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/world/landRocks.js`

WILD LANDS: rocks across the land, read from the shape of the finished ground. A pixel is cut into 16 x 16 cells of
8 samples (51 m); each cell offers one seeded point, and the ground round it (a five-sample cross, then one three
times wider) says what stands there, by the land's climate:
  a crest (the ground falls away on every side) in the mountains: crags, and now and then spires;
  a wall (steeper than 3 units a sample): a slab set into the band, faced outward, in walled lands;
  the foot of a wall (level, with ground 8 units higher within 4 samples): fallen boulders;
  a knob in the woods: a tor; a canyon floor in the desert: hoodoos (stacks); the haunted woods: shards;
  the sea under a high coast: sea stacks; and boulders scattered thinly anywhere else.
Rivers carry rocks in their beds, at their edges only: the widest hull that floats in the reach keeps a lane of
1.5 of her beam down the middle (HULL_BEAMS; Come Sail Away lists drafts, not beams). No rock stands where any of
its footprint touches a pass lane (cliffForms.js passLane), a road or track, a river or lake (bar its own), a
crossing, or a town's or a site's footprint. Pure and seeded: a pixel gives the same rocks on every client.
Built through world/rockFormationClient.js as the WoD formations are, and wired by world/pixelBuild.js
(placeLandRocks). More: tools/codex/cards/wild-lands-land-rocks.md.

## `src/world/bridgeKit.js`

WILD LANDS: the bridges and fords where roads and tracks cross the rivers (world/riverField.js Crossing records),
built in code. The frame: metres, x along the road from the near bank (-span/2) to the far one, y up with the deck's
top at 0, z across. Every kind's walk is level at the deck from bank to bank, and where a bank lies lower than the
deck a ramp comes down to it at 12 degrees (never past 15, so it is walked as a road is).
  bridge-stone  dressed-stone arches, one for every 12 m or less, on piers in the river, with parapets;
  bridge-timber a trestle: a plank deck on stringers, on bents of posts every 6 m or less, with rails;
  bridge-high   tall stone arches over a great river, the middle opening clearing MAST_CLEAR_M over the water so
                every hull sails under it (comeSailAwayHulls.js lists no mast heights: the tallest is taken as 13 m);
  footbridge    the same high arches, two metres wide;
  ford          stepping stones a stride apart, their tops just out of the water (the bed is raised there too).
The colliders are the walk, the parapets and rails, and the piers and posts (the arches' curves stay drawn only, so
nothing walkable leans). Placed per pixel by world/riverCrossings.js; the pictures are render/bridgeArt.js's.
More: tools/codex/cards/wild-lands-crossings.md.

## `src/world/doorFrameFit.js`

Doors fitted to their own doorway, for the Close interior gaps row (mods/features.js). A building's action doors
(models 9000-9004) are 48 units wide and 88 tall, and they hang in doorways a little larger, by different amounts, so
the room behind shows through the gap. Daggerfall Unity hangs the same models in the same places and shows the same
gaps (DaggerfallInterior.cs, AddActionDoors).

Each closed door is measured against its room: from the middle of each narrow face (the two sides, the top, the
foot), straight out, the distance to the first face of the room. An edge with a face between MIN_GAP and MAX_GAP away
moves out by exactly that distance, so it stops on the jamb, the floor or the lintel; a fixed move would lay the
door's border on the wall where the doorway is the door's own size. A door that stands proud of its wall first moves
back into it along its thickness, its pivot with it. The door is drawn on its own fitted copy and keeps that size as
it swings; its collider keeps Daggerfall Unity's size.
