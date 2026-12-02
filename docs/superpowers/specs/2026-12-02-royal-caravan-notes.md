# The Royal Caravan: the owner's brief and decisions (notes for the next plan)

Date: 2026-12-02. Input for the brainstorm and plan that replace the Royal Wagon's first model, room and Star Reader
(built on `feat/royal-wagon`). Not a spec yet.

## What the owner sent

A concept sheet ("The Royal Caravan: a mobile observatory and royal salon for reading the stars"), a top-view floor
plan, a palette and a long prompt, then an orthographic reference sheet (side, front, rear, top views on a metre grid).

The prompt's main points:

- **Procedural geometry only.** No imported models, no GLTF, OBJ or FBX, no downloaded or AI textures, no billboards
  for major parts, and no invisible walls. Procedural canvas textures are allowed. It should be low-poly and retro, and
  impress through its silhouette rather than its polygon count.
- **Shape.** Exactly **two large rear wheels** and no front wheels. A retractable front support when it stands still.
  A driver's bench outside at the front. A side entrance with folding stairs.
- **Cabin.** Dark walnut lower panels, purple and midnight-blue sections, gold and brass trim, curved corners, tall
  framed windows, celestial motifs, banners and lanterns.
- **Glass observatory roof.** Segmented panes, brass ribs and a crown finial. It must show the **real in-game sky**,
  never stars baked into the glass.
- **Interior.** A real walkable interior: wooden floor, pillars, windows, warm light, two large empty furnishing
  zones (A at the front, B at the rear) and the Star Reader in the centre with room to walk around it. It uses the
  existing decor system, with furniture stored relative to the caravan. Furniture may not block the door, the reader's
  area or the paths.
- **Star Reader.** A large armillary sphere: a pedestal about 1.3 m across, about 2.4 m tall, 3 or 4 nested brass rings
  up to about 1.6 m across, and a glowing core. The rings turn slowly at different speeds, frame-rate independent. The
  core pulses. Its options are "Read the Stars", "Activate Stargazing" (dims the room and brightens the instrument) and
  "Close". The design must leave room to extend these later, and it gives no combat buffs or rewards.
- **Four horses** in two pairs, with royal purple caparisons and gold harness. The harness is drawn and connected to
  the chassis, and the horses' movement follows the travel state. The four must not be four expensive separate
  systems.
- **Multiplayer and performance.** The server is authoritative over ownership, position, access, furniture and
  persistence. Reuse shared materials, instance where it helps, use simple colliders, add distance simplification,
  keep dynamic lights to a few, dispose of everything and never duplicate after a reconnect. If moving interiors are
  not reliable, build a stable parked interior first and don't fake the rest.
- **Phases.** A: a visual prototype with screenshots. B: interaction. C: furnishing. D: multiplayer and travel.
  E: validation.

**Palette:**

| Colour | Hex |
|---|---|
| Royal purple | `#291C40` |
| Midnight blue | `#18263D` |
| Antique gold | `#C5A05A` |
| Dark walnut | `#493025` |
| Astral blue | `#A3D9EF` |

## Measurements read off the reference sheet

- **Cabin:** about 8.3 m long and about 3.7 m wide, 4.5 m over the rear wheels and fenders.
- **Body and roof heights:** walnut lower panels from about 0.5 m to about 1.3 m, eaves at about 3.1 m, glass dome to
  about 4.6 m, crown finial at about 5 m. In the top view the dome has gold ribs and three rings of panes around a
  crown.
- **Wheels:** two rear wheels about 2 m across, their centres about 1.8 m from the rear, inside fenders.
- **Door and windows:** a right-side door at about 5 to 6 m with folding steps. Three arched windows on each side,
  plus the door. Three arched windows at the front and three at the rear.
- **Front:** the driver's box runs from about 8.5 to 10 m, with its seat about 1.5 to 2 m high. A support leg stands
  under the front of the cabin.
- **Team:** a single pole to about 19 m, with four horses in two pairs at about 11 to 14.5 m and 16 to 18.5 m, wearing
  gold straps.
- **Whole rig:** about 19 m long, twice the Caravan's. Check the turning room and the town gates. If it doesn't fit,
  propose a shorter pole to the owner.

The floor-plan mockup says 8 m × 4.5 m. The concept sheet says 6.2 m × 3.4 m. The prompt and the reference sheet,
8 × 4.5 m, win. Adapt them to the world's scale and check them on the screenshots with the owner.

## The owner's decisions (2026-12-02)

1. **Order:** finish the Royal Wagon plan first (Tasks 8 to 10 are done), then write a **new plan** for the Royal
   Caravan from this brief, starting with phase A (prototype and screenshots).
2. **Four real horses:** the team needs four horses bought at a stable and pulls with all four, like today's team
   rule.
3. **The sky through the dome:** the interior stays a separate scene entered through the door, like today's Caravan
   room, which is stable and already saved by the decor system. Draw the **real game sky** (time, stars, weather)
   behind the glass dome inside that scene. Today interior frames clear to black (`sceneFrame.js:127`). The interior
   can only be visited while the caravan is parked.
4. **Star Reader menu:** Read the Stars, Stargazing, **Royal upgrades** (today's star menu: gold and cinders for the
   tiers), Close.
5. **Textures** are procedural only. The owner offered textures generated by ChatGPT. They are not needed, but the
   owner will provide reference art if asked.

## Carried over from the Royal Wagon build

- **The first royal model:** `tools/bakeRoyalWagon.mjs` makes `src/assets/wagons/royal.json` (front wheels,
  6 seats, 2 horses). `MEASURED.royal` and `seatsFor` hold the seats. The room is the Caravan's
  (`CARAVAN_ROOM`, shared `CARAVAN_SCENE_NAME`, the "Caravan" words). The Star Reader is a small 3D record
  (`src/world/starReaderModel.js`). All of these get replaced.
- **To fix in that plan:**
  - The royal room still says "Caravan" and shares the Caravan's decor scene.
  - The `createRoyalWagonHost` deps line in `world.js` (about 1,400 characters) should move into a wiring module.
  - `worldModes.js` imports `storedSession` for `registered`; `world.js` could pass it through `royalYard` instead.
- **Play tests still owed** (none has run in a browser): the star menu buy (Task 7), the homing star (Task 8), party
  homing with two tabs (Task 9), and refusing while aboard a ship.
- **Waiting on PR #324:** Security lowering overland hold-ups (Task 11 of `2026-12-02-royal-wagon.md`).

## After phase A (2026-12-02): what the later plans must do

Phase A is built on `feat/royal-wagon`: the plan is `docs/superpowers/plans/2026-12-02-royal-caravan-phase-a.md`, and
the screenshots come from `tools/royalWagonProbe.mjs` and `tools/royalCaravanShots.mjs`.

**Before the switch can go on (plan D):**
- **Exterior glass:** the world never draws the exterior dome glass. `horseCartPool.js` doesn't upload or draw
  `parts.glass`, so a parked Royal Caravan shows a hole in its dome.
- **Four horses:** `WAGON_KINDS.royal.horses` is still 2 (ruling R1), but `poleGeometry` draws the leaders' yoke and
  swingletree. The four-horse rule and the pool's pair logic change together.
- **Rig length:** `rigLengthOf` only counts the hitch (10.1 m), so it gives about 12 m against the real rig's
  19 m.
- **Resting on the leg:** `hitchPitch` stays 0 for royal, so in the world the leg and steps float. Rest it on its leg
  with `restPitchOf('royal')` and ground the step with `door.stepY`.
- **The road:** steering and pitch while pulled, and checking that the rig fits through town gates.

**Text and furnishing (plans B and C):**
- The royal room is still called "Caravan" (`caravanRoomHost.js` building name, `CARAVAN_TEXT.where`).
- The Decorate/paint menu repaints the Caravan's records.
- The door's clear area overlaps the walkway. Only zones A and B are kept clear of both.
- There is a warm light over zone B but no lantern model there.

**Seen on the phase A screenshots, for the owner's verdict:**
- A rib end pokes past the dome's base ring on the right.
- The room's window panes are opaque, so the sky shows only through the dome.
- The room is lit about the same by night as by day.
- The inside walls look noisy.
- The horses have no caparisons yet.

## After phase B (2026-12-02): the Star Reader's menu

Phase B is built on `feat/royal-wagon`: the plan is `docs/superpowers/plans/2026-12-02-royal-caravan-phase-b.md`.
The Star Reader opens a menu: Read the Stars (a decorative chart of the month's constellation, both moons and three
lines), Stargazing, Royal upgrades (the owner's alone) and Close. The screenshots come from
`tools/royalCaravanShots.mjs --phase=b` (the menu, tonight's chart, a chart four months on, and the room at 23:30
without and with Stargazing).

**Still open:**
- **Two clocks:** the chart's moons and date read the world clock (worldMinutes), while the dome draws the sky from
  `skyMinutes`. With a shared clock whose sky source differs, the chart's moons can differ from the dome's.
- **Not all light dims:** while stargazing, the room's ambient light and Improved Interior Lighting's lights stay as
  they are. Only the room's own lights, the lantern's light and the core change. The lantern's flame model and the
  room's window panes stay bright, so the panes are the brightest thing in the dark room.
- **Windows outside the two slots:** a window shown outside `townTalk.overlay` and the interior's `interiorWin` does
  not end Stargazing.
- **The stop hint** is a toast through `say`, so it is not seen with the HUD hidden (as in the screenshots).
- **Play tests still owed:** none of phase B has been played in a browser with the switch on: the menu as owner and as
  guest, the chart's Close back to the menu, Stargazing through a door, a teleport or homing, and another window.

## After phase C (2026-12-02): furnishing

Phase C is built on `feat/royal-wagon`; the plan is `docs/superpowers/plans/2026-12-02-royal-caravan-phase-c.md` and the
card `royal-caravan-furnishing`.

**Built:**
- The owner furnishes the room with the usual decorator, only in zones A and B (`royalFurnish.js`, through `placeOk`).
  The door lane now runs from the right wall to the walkway, so the two no longer overlap.
- Five royal pieces (desk, bookcase, telescope, star tapestry, chaise; models 991840 to 991844, pictures on archive
  99184), offered only in the royal room.
- The room is called "Royal Caravan" in its building name, the decorator and the door's refusals. It has no paint menu,
  no templates and no Decorators row.
- A brass lantern hangs over zone B, where its light already was.

**For the owner to judge:** the screenshot run was dropped for speed, so nobody has seen the pieces or the lantern in
the game yet. Before the switch goes on, look at the five pieces in the room by day and night, the lantern over zone B,
the decorator's catalogue in the room, and a refused placement in the walkway. `tools/royalCaravanShots.mjs` has no
`--phase=c` yet.
- Both end walls have three windows from 0.87 m above the floor, so a tall piece against the rear wall (the tapestry
  or the bookcase) covers one. Zone A has a side window at z 4.55..5.25 on each side wall, and the front end wall has
  its three windows, so tall pieces there cover windows too. Zone B's side walls have no windows.
- The decorator shows a refusal as its usual line only. There is no red ghost.

**Checked by tests, not in the browser:** the room the host judges is the entry's own descriptor, with its turn
(`interiorCabin = hit.sailingCabin`, `modes.caravanRoom`, world.js `room`). A desk stood through the room's matrix is
accepted in zones A and B and refused in the walkway and the door lane at turns 0, 90, -135 and 180.


**Phase D still owes:** sync and server authority for furniture (C keeps the save's scene cache and the relay's
`caravan` document, written by the owner).


## After phase D (2026-12-02): the road, the team and the relay

Phase D is built on `feat/royal-wagon`; plan `docs/superpowers/plans/2026-12-02-royal-caravan-phase-d.md`, cards
`royal-caravan-world` and `royal-caparison`. The screenshot run was dropped on the owner's word, so no picture of
phase D exists (the Task 8 shots, `tools/royalCaravanShots.mjs --phase=d`, were never written).

**Built:** four horses on one pole (`TEAM_MAX` 5); the rig at rest on its leg with the pole near the ground and held
at the collars in harness; glass dome in the translucent pass, a far body past 120 m; a gold harness; caparisons
painted on the horse texture; the gate rule at walled cities; the relay's deed check (`world284`) and room gate, with
the account service's `/v1/mod/royal-deed` (`acct207`).

**The gate measurement** (`tools/royalGateProbe.mjs`, the open city gate): clear width 8.125 m, clear height 5.075 m.
The rig is 4.5 m wide and 5.0 m to the crown. With a 0.2 m side margin and 0.2 m headroom it failed by 12.5 cm in
height; ruling D6 cut the headroom to 0.05 m, so it passes with 7.5 cm to the lintel (2.5 cm effective). Parking at
the edge stays as the fallback for a smaller gate, but with one gate model it is unreachable today.

**Off-tracking** (rear of a 11.9 m rig, how far it cuts inside the track):

| Turn radius | Cut inside |
|---|---|
| 8 m, 10 m | rear cannot follow (equals R) |
| 12 m | 10.45 m |
| 15 m | 5.87 m |
| 20 m | 3.93 m |

**Rulings:** D1 caparisons painted (no skirt mesh); D2 the relay's entry check is royal-only, Caravan unchanged; D3
parked at the edge if the rig does not fit; D4 rig 18.45 m (nose reach), not 19 m; D5 the door step stays an
unpitched ground point; D6 gate headroom 0.05 m; D7 a following team on foot is not judged at the gate; D10 the parked-horse
flag is royal-only and a refused visitor gets its own "You step outside." line, fixed after the final re-review.

**Known and deferred:** the pick box is not tilted at rest; the far switch has no hysteresis (lanterns can flicker at
120 m); the dome hole on show wagons was fixed in 5cc3d35a; the mane hides most of the
crinet; party and guild doors are judged by the client, not the relay; an orphaned save row gives a persistent 503
(fail open); a refused visitor now steps out with a line (88f56db2).

### The switch-on checklist (phase E)

Turning `royalWagon` on needs all of these. State today, 2026-12-02:

1. **Phases A to D built, and the owner has judged their screenshots** (rib end, opaque room panes, night lighting,
   noisy inside walls, caparisons): built; NOT judged, as the owner dropped the screenshots (no phase C or D pictures).
2. **Phase C built** (furnishing, the room's own decor scene, no "Caravan" words in the royal room): built.
3. **Play tests owed**, in a browser on `selfhost/start.mjs` with two players: NONE DONE. Buying a tier at the Star
   Reader; the homing star alone and with the party (tier 4); refusing homing aboard a ship; hitching with 2, 3 and 4
   horses; driving to a walled city's gate; parking, resting and re-hitching; a guest entering with each door
   setting, turned away while the caravan moves; a reconnect while another player's royal is in view; frame time with
   two Royal Caravans on screen within budget on the owner's box.
4. **Servers on the box:** `GATE_SIGNING_KEY` set (without it the relay trusts the kind); `ROYAL_DEED_URL` in
   `selfhost/relay.toml` (done in the repo; check the box); deploy order: account service `acct207`, relay
   `world284`, then the site.
5. **PR #324** (Security against overland hold-ups) merged, or the owner accepts turning on without it: the owner
   chose to ship without it.
6. **The flip:** `royalWagon: true` in `src/mods/contentOff.js` (client and relay both read it, so rebuild both):
   done (176ae1a0).
7. **The words:** a plain-words `CHANGELOG.md` line, and rerun `node tools/l10nExtract.mjs`: done.
8. **Checks:** `npm run check`, all `tools/royal*.test.mjs`, the wrangler dry runs, and the cards updated for
   "switched on": done (the wrangler dry runs ran in `npm run check`'s build only; deploy checks are the owner's).
