# The Royal Caravan: phase A design (prototype and screenshots)

Date: 2026-12-02. Branch: built on `feat/royal-wagon` (PR #337). The owner's brief, measurements and decisions are in
`2026-12-02-royal-caravan-notes.md` next to this file. Read that first: this document doesn't repeat it.

## Intent

The Royal Caravan replaces the Royal Wagon's first model, room and Star Reader. It is a mobile observatory and royal
salon, the biggest thing on the roads, meant to impress by its silhouette. Phase A builds its look and nothing else:
the exterior with its four-horse team, the interior room, and the Star Reader. It ends with screenshots the owner
judges. Later plans wire it into the game: B is the Star Reader menu, C furnishing, D travel and multiplayer.

The point of doing phase A alone: if a measure or a shape is wrong, only the prototype changes.

## Goals

1. **Exterior model.** Built by a bake tool, procedural geometry only, at the reference sheet's size: cabin about
   8.3 × 3.7 m (4.5 m over the wheels), eaves about 3.1 m, dome to about 4.6 m, crown about 5 m.
   - **Wheels:** two large rear wheels (about 2 m across) inside fenders, and no front wheels.
   - **Front:** a support leg under the front, and the driver's box outside at the front.
   - **Door:** on the right side, with folding steps.
   - **Windows:** three arched windows a side, three at the front and three at the rear.
   - **Dome:** glass, with brass ribs, three rings of panes and a crown finial.
   - **Decoration:** banners and lanterns.
2. **The team.** A single pole with four horses in two pairs, in royal purple caparisons and gold harness. The harness
   is drawn and joins the pole and chassis. The whole rig is about 19 m.
3. **Interior room.** Wooden floor, pillars, the windows, warm light, and two empty furnishing zones: A at the front,
   B at the rear. The Star Reader stands in the centre with a walkway around it. The door stays clear.
   - Through the dome you see **the real game sky**: time of day, stars and weather.
4. **Star Reader model.**
   - **Shape:** an armillary sphere with a pedestal about 1.3 m across and about 2.4 m tall. It has 3 or 4 nested
     brass rings, up to about 1.6 m across, and a glowing core.
   - **Motion:** each ring turns slowly at its own speed. The motion depends on elapsed time, not frame count. The
     core pulses.
5. **Textures.** Painted by code from the palette (purple, midnight blue, antique gold, walnut, astral blue) with
   celestial motifs. No image files from outside.
6. **Screenshots** through the game's own renderer, lights and sky:
   - the exterior three-quarter view and side view, by day and by night;
   - the exterior standing still on its support leg;
   - the team from above;
   - the interior towards the front, towards the rear, and up through the dome, by day and by night;
   - the Star Reader close up, in two shots a few seconds apart so the rings visibly move.
7. **Name.** "Royal Caravan" replaces "Royal Wagon" in player-facing text: `WAGON_KINDS.royal.name`, the yard and the
   Star Reader's words. The kind key stays `royal`.

## Non-goals (phase A)

- **The Star Reader's options.** "Read the Stars", "Stargazing" and "Royal upgrades" belong to plan B. Phase A keeps
  today's star menu working on the new model.
- **Furnishing.** The decor system in the new room and the zone rules belong to plan C.
- **The game's behaviour with the new model:**
  - travel, pulling, the four-horse rule at the stable, and the road physics of a two-wheeled heavy wagon;
  - multiplayer sync;
  - level-of-detail simplification.
  All of this belongs to plan D, which also checks town gates and turning.

## Anti-goals

- **Nothing imported or faked:**
  - no imported models or downloaded or AI-made textures;
  - no billboards for major parts;
  - no stars painted into the dome glass;
  - no invisible walls.
- **The feature stays off.** Nothing in phase A may change the game for players while `royalWagon` is false.
- **Nothing breaks.** The Caravan, the other wagons and the tests from the Royal Wagon branch keep working.

## Constraints

- **Pipeline (approach 1, chosen by the owner).**
  - `tools/bakeRoyalWagon.mjs` is rewritten. It builds the geometry with `src/world/galleonMesh.js` (`MeshBench`,
    `box`, `prism`) and writes `src/assets/wagons/royal.json` in the shape the game already reads.
  - It prints the new `MEASURED.royal`, which goes into `src/world/wagonModels.js`, and the hitch.
  - Parts that move (the rings, the core, the wheels if the format needs it) are separate named parts.
  - The file may grow to about 500 KB.
- **Textures** are painted at load time on a canvas from the palette, in a small module next to `wagonArt.js`. The
  royal kind uses that module instead of the Daggerfall archive.
- **Interior room.**
  - The room becomes the royal kind's own room model, next to `caravanRoomModel.js`, sized to the new cabin.
  - It has its own scene name, so it stops sharing `CARAVAN_SCENE_NAME`.
  - The room bounds are written as one frozen record, like `CARAVAN_ROOM`, so plan C can use them.
- **Sky indoors.**
  - Use the precedent at `src/scenes/worldModes.js:11354`: the Arena floor and the Ketch ship call
    `host.drawSky(...)` after the opaque pass, so the sky shades only pixels nothing nearer claimed.
  - The room's opaque geometry leaves the dome open. The glass panes and brass ribs are drawn over the sky: panes as
    faint translucent tint, ribs opaque.
- **Four horses.**
  - `teamSidesOf` in `wagonModels.js` knows one horse or one pair, and the horse code is in `horseRig.js`,
    `horseView.js` and `roadTeams.js`.
  - Phase A adds a second pair ahead along the pole, for the royal kind only: `horses: 4` in `WAGON_KINDS.royal`, and
    a team layout giving four positions.
  - The four share one rig and one draw batch. They must not be four independent systems.
- **Two wheels at rest.** The small cart already has two wheels and pitches forward at rest (`CART_REST_PITCH_DEG`,
  `cartLevel`). The royal kind follows the same idea, resting on its support leg instead of its shafts.
- **Size.** The owner accepted an enormous rig. Where it can't pass in a town, it is parked outside, and the model is
  never shrunk to fit. One scale constant in the bake tool lets plan D or the owner change it.
- **Repository rules.**
  - Host files must not grow: check with `node tools/worldBudgetCheck.mjs`.
  - Player text goes through `t()` and `node tools/l10nExtract.mjs`.
  - Codex cards are updated: `royal-wagon.md` and the wagon kinds card.
  - `npm run check` passes.
  - Since the feature is off, there is no CHANGELOG line, except the rename if any player-visible text changes while
    off. It doesn't.

## Approaches considered

1. **Bake a JSON model with today's pipeline, textures painted from the palette, and screenshots through the real
   renderer.** Chosen. What the screenshots show is what plan D ships, and changing a measure means one fast rebake.
   The cost is a bigger model file.
2. **Build the geometry in the browser at load time.** Rejected. It is a different path from every other wagon:
   the hitch, seats and room code read baked measures today. It also slows loading.
3. **A throwaway prototype page.** Rejected. It has no game lighting or sky, so its screenshots don't tell the truth,
   and the work would have to be redone.

## Decided by the owner

- **Size:** the reference sheet's size, an enormous rig.
- **Two wheels:** two rear wheels with a support leg.
- **Horses:** four real horses (the stable rule comes in plan D).
- **Interior:** a separate scene behind the door, with the real sky behind the dome, visited only while the caravan
  is parked.
- **Star Reader menu (plan B):** Read the Stars, Stargazing, Royal upgrades, Close.
- **Textures:** procedural only.
- **Scope:** this plan stops at phase A's screenshots.

## Answers from the codebase (after the builder check)

1. **Units.** Game units are metres. `MEASURED` and `horseRig.js` horses are real-size metres, and the Caravan's
   rig is about 9.5 m of them. The sheet's metres go in as they are. Whether 19 m looks right next to the horses is
   for the owner to judge on the screenshots. The scale constant exists for that.
2. **Glass and moving parts need no new renderer work.**
   - **Glass:** `renderer.drawMesh(mesh, model, remap, { translucent })` draws translucent meshes (POI-2,
     `src/render/meshAlpha.js`). The dome panes are their own mesh, drawn translucent after the sky.
   - **Moving parts:** the wagon loader already gives wheels their own pivots and geometry (`wagonModels.js`, the
     `wheel*` roles). The Star Reader is its own model (`src/world/starReaderModel.js`), so each ring can be drawn
     with its own model matrix.
   - **If needed:** a small renderer addition is allowed only if one of these proves impossible, and it must be
     recorded in the plan.
3. **Interior and sky.**
   - The room is built in JS like `caravanRoomModel.js` (`MeshBench` plus `planarUv`), not as a JSON file.
   - No room uses the indoor `drawSky` hook today. The predicate for "the royal room shows the sky" lives in the royal
     module, and `worldModes.js:11354` only gains one `|| host.royalWagon?.skyIndoors?.()` term. That is the whole
     host growth.
   - Warm light and the core's glow go through the point lights the interior frames already pass to
     `renderer.setPointLights`.
4. **Screenshots** (my call). `tools/royalWagonProbe.mjs` draws the model and horses through the real `Renderer`, but
   with no world and no sky. So:
   - the exterior model shots come from the extended probe;
   - the shots in the world and in the room with the real sky come from the game run locally with `sh tools/fetch-data.sh`
     data, Playwright and Chromium, with the `royalWagon` switch flipped **in the working tree only, never committed**.
5. **Two wheels** (my call). The bake loader assumes a front axle for every kind but the cart: `kind !== 'cart'`
   before `the ${kind} has no front axle`, and `poleGeometry` starts the pole at `MEASURED[kind].frontAxle`.
   - Phase A replaces those `kind` checks with a measured property (for example `MEASURED[kind].twoWheel`) that the
     cart and the royal kind share.
   - For the royal kind the pole starts under the front of the chassis, and `teamSidesOf` grows into a team layout
     that returns four positions.
   - How the two-wheeled royal pitches and steers on the road while pulled is plan D's. Phase A only shows it standing
     on its support leg and hitched level.

## Left to the builder

- **Exact proportions** within the sheet's measures: pane count, banner and lantern placement, how the walkway is
  laid out, which pillars carry the eaves.
- **Seats** (the kind has 6): where they sit, as long as they fit the new cabin and `seatsFor` still works.
- **Separate parts:** whether the wheels need to be separate parts in the JSON.
- **The probe tool:** how it stages each shot. Extend `tools/royalWagonProbe.mjs` or replace it. Screenshots go to the
  scratchpad, and the owner is sent them.
- **Textures:** the canvas texture size and its atlas layout.
