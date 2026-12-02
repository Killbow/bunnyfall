# The Royal Caravan: phase C design (furnishing)

Date: 2026-12-02. Branch: `feat/royal-wagon`. This builds on phase A (`2026-12-02-royal-caravan-design.md`) and
phase B (`2026-12-02-royal-caravan-phase-b-design.md`), with the owner's notes next to them. Phase D (the exterior,
horses, road, rig length and server sync) is planned and built at the same time, on the same branch.

## Intent

The owner furnishes the Royal Caravan's room with the decorator everyone already knows, from the same catalogue as the
Caravan, plus a few royal pieces painted in the owner's palette. Furniture goes only in the two furnishing zones, A at
the front and B at the rear, so the door, the walkway and the Star Reader always stay clear. Guests look and never
furnish.

C also fixes what phase A left in the room: it still says "Caravan", its paint menu repaints the Caravan's records, the
door's clear area overlaps the walkway, and the warm light over zone B has no lantern.

## How furniture is stored today (the answer the owner asked for)

The royal room is furnished exactly as the Caravan is:

- **Where it is kept:** the placed pieces belong to the character's save. They are in its scene cache under the room's
  own scene name, `ROYAL_SCENE_NAME` (`'Royal Caravan [ROYAL1]'`, `src/travel/caravanRoom.js`), kept for good by
  `addPermanentScene`. Phase A already gave the royal room this scene of its own, so it no longer shares the Caravan's.
- **Relative to the caravan:** pieces are saved in the room's own unturned frame (`turnCaravanScene`, `roomToSaved`).
  A caravan parked facing another way shows them where they stood in the room.
- **Paid for:** from the purse, as in the Caravan and a ship (`decorRoomHere` gives `kind: 'caravan'`).
- **What guests see:** the owner's client sends the piece list to the relay's `caravan` frame (room `caravan:<k>`,
  only the owner may write it, kept 72 hours). A guest's client stands that list. The account service stores nothing.

So C saves through the save's scene cache and the existing relay document, and adds no server part. Server authority
over furniture is phase D's.

## Goals

1. **The decorator works in the royal room.** It offers the whole existing catalogue, as in the Caravan, plus the royal
   pieces.
2. **Five royal pieces,** procedural and painted from `ROYAL_PALETTE` on canvas pictures:
   - **Writing desk:** walnut, with gold trim and a star-chart top.
   - **Bookcase:** walnut, with rows of purple, midnight and gold book spines.
   - **Telescope:** a brass tube on a walnut tripod, tilted towards the dome.
   - **Star tapestry:** a midnight-blue wall hanging with gold stars, a crescent moon and a gold-fringed hem. It hangs
     flat against a wall.
   - **Royal chaise:** a purple, gold-trimmed daybed with walnut legs. It is furniture only: no bed and no rest.
3. **The royal pieces are offered only in the royal room.** They join the catalogue the way the guild hall's notice
   board does: appended after the scanned catalogue, so no existing piece's name or number moves.
4. **Only zones A and B take furniture.**
   - A piece is refused when any corner of its floor footprint falls outside zone A or zone B. The zones grow out to the
     walls they touch, so a bookcase or a tapestry can stand against a wall.
   - The refusal is the decorator's usual red ghost and a line in the usual place, through the decorator's existing
     `placeOk` seam (`decorTool.js` `whyNotHere`).
   - The rule holds however the caravan is parked, because it is judged in the room's own frame.
5. **Only the owner furnishes.**
   - A guest never gets the decorator. This is already true for any visit, because `decorOwnerHere` is false on one.
   - In the royal room the Caravan's "Decorators" (friends sending templates) is off both ways. The owner's room has no
     Decorators row, and a guest is never offered a template draft.
6. **The fixes from phase A.**
   - **Name:** the room is called "Royal Caravan" (the building name in `caravanRoomHost.js`). The decorator says
     "Your Royal Caravan", and the door's refusals say "Royal Caravan". The Caravan keeps `CARAVAN_TEXT` unchanged.
   - **Paint:** no paint menu in the royal room. Its palette is fixed in C.
   - **Door and walkway:** the door's clear area becomes a lane from the right wall in to the walkway's edge, so the
     two make one clear path and no longer cover the same floor twice.
   - **Lantern:** a royal lantern model (brass, with astral glass) hangs where the zone B light already is. It is
     drawn with the dome's ribs and has no collider.

## Non-goals

- **The horses' caparisons** (phase D).
- **Server authority, sync and checks for furniture** (phase D). C keeps today's save and relay document.
- **A royal paint set** for the room.
- **Floor markings** that show the zones while decorating.
- **Using the pieces:** looking through the telescope, writing at the desk, or resting on the chaise.
- **Lights in the royal pieces:** a catalogue model carries no light today.
- **Changing the Caravan:** its room, paint, templates, words and catalogue stay as they are.
- **The zone A lantern:** it stays the block's classic hanging lantern, which the owner can already take out.

## Anti-goals

- **Nothing imported:** no model or texture files, and no images fetched at run time. The pieces and their pictures
  are made by code.
- **No invisible walls:** the zone rule refuses a placement. It never pushes or blocks the player.
- **Nothing is silently lost:** the rule never deletes or moves a piece already standing. A piece outside the zones can
  be moved into one or taken back as usual.
- **No hidden renumbering:** adding the royal pieces never changes any existing catalogue name.
- **No reach into the Caravan:** a royal fix never changes what a Caravan owner or guest sees.

## Constraints

- **Switch:** `royalWagon` stays `false` in `src/mods/contentOff.js` in every commit. Screenshots flip it only in
  Vite's memory.
- **Host files:**
  - `worldModes.js` and `world.js` must not grow (`node tools/worldBudgetCheck.mjs`).
  - C changes about six existing lines in `worldModes.js` and adds none. Those lines are named in the plan.
  - `world.js` is not touched.
- **Text:** player text goes through `t()`, then `node tools/l10nExtract.mjs`.
- **Ids:**
  - The pieces' models are `991840` to `991844`, beside the Honor Shop's `991820`.
  - Their pictures are archive `99184`, beside the Honor Shop's `99181` to `99183`.
  - Nothing else uses either range today.
- **Pictures:** served as vendor textures with a `build` (`addVendorTextures`, as the Honor Shop's are). They show in
  the room, in the decorator's tiles and for guests, with no upload step on room entry.
- **The wagon's own pictures** (`wagonArt.js` `TEX`, `royalCaravanArt.js`) are not changed: D may change them for
  caparisons and looks.
- **Tests:** `node:test`, in `tools/royalCaravan.test.mjs`.
- **Cards:** a new card, `royal-caravan-furnishing` (250 words or fewer, parent `royal-wagon`). The `royal-wagon`
  card is left to D.
- **Checks:** `npm run check` passes.

## Shared with D

C touches these files, which D may also change. The controller sequences them:

- **`src/scenes/worldModes.js`:** in-place edits to existing lines only.
- **`src/world/royalRoomModel.js`:** C changes `ROYAL_DOOR_CLEAR` and adds `ROYAL_FURNISH`. D's bake may change
  `MEASURED.royal`, which these read.
- **`src/travel/caravanRoomHost.js` and `src/travel/caravanRoom.js`:** C changes the room's name and its words.
- **`src/systems/royalWagon/royalWagonHost.js`:** C adds one returned method, `placeOk`.
- **Test and screenshot tools:** `tools/royalCaravan.test.mjs` (both append) and `tools/royalCaravanShots.mjs` (both
  add a `--phase`; it has uncommitted phase B edits today).
- **Strings and docs:** `locales/en/Port_Strings.csv` (regenerated by both), the Royal Caravan row of `docs/GUIDE.md`,
  and the notes file.

## Approaches

1. **The existing decorator, with royal pieces as registered code-built models, and the zone rule through
   `placeOk`.** Recommended.
   - **The pieces:** they are `registerCustomModel` models, as the Honor Shop's map table is, listed after the scanned
     catalogue as the hall's notice board is, and filtered by `room.royal` in `decorRoomEntries`.
   - **The rule:** a pure function in the royal module, reached from the decorator's existing `placeOk` dep.
   - **Why:** saving, paying, visits, undo and the tiles all stay the decorator's own, and the room gains furniture
     with no new storage.
2. **A royal furnishing tool with fixed slots,** for example six sockets in A and B. Rejected: the owner asked for the
   existing decor system, and this would duplicate saving and visits.
3. **The royal pieces as Honor Shop-style rewards.** Rejected: that row is for homes only and held on the account, and
   these pieces are plain furniture paid in gold.
4. **Painting the pieces into the wagon's own records** (`WAGON_ARCHIVE`, the `rc*` pictures). Rejected:
   - those records are put on the renderer only on entering the room, so the decorator's tiles could show them blank;
   - they also change with the wagon's looks, which D may change.

## Decided by the owner

- **Catalogue:** the existing decor catalogue, plus a few procedural royal pieces in the palette.
- **Who furnishes:** only the owner. Guests only look.
- **Storage:** furniture is stored relative to the caravan, in the room's own decor scene.
- **Where:** only zones A and B take furniture. Nothing ever blocks the door, the walkway or the Star Reader.
- **Fixes in C:** the "Caravan" name and words, the paint menu, the door and walkway overlap, and the zone B lantern.
- **Left to D:** caparisons, and server authority and sync.

## Left to the builder

- **The pieces' shapes and pictures:** exact proportions, within these limits:
  - every piece fits inside zone A and inside zone B;
  - the desk is 0.75 to 0.85 m high;
  - the bookcase is under the eaves;
  - the telescope is at most 2 m;
  - the tapestry is at most 8 cm deep;
  - the chaise is at most 1 m high.
- **How a wall piece is judged:** a piece with no footprint (an empty `footprintOf`) is judged by its point.
- **The refusal's wording:** it says plainly that furniture goes at the front or the rear, clear of the Star Reader and
  the door.
- **The lantern:** its shape, and the exact height it hangs at, near the light's.
- **The screenshots:** how they are staged, as long as nothing is written to a save.
