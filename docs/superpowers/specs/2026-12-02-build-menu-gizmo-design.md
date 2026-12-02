# Build menu, furniture names and the build gizmo

Date: 2026-12-02. Branch: `feat/build-gizmo` (from `origin/main` at 8e406557e2).

## Why

The owner's own example: to put a fireplace in a home today they open the build menu, press **Decorations**, pick a
**size**, half-remember which one it was, scroll through "Decoration 1, 2, 3…" until it turns up, and then fight the
mouse to place it. Two problems, in this order:

1. **You cannot find a piece by what it is.** Daggerfall's files carry no names, so the catalogue
   (`src/homes/decorCatalogue.js`, `decorCatalogue()`) names only beds, house containers, lights and the two IIL
   fireplaces; everything else is `KIND_ONE[kind]` plus a number ("Furniture 16", "Decoration 3"). Nearly every
   classic model lands in one **Furniture** bucket. Search can only match those numbered names.
2. **Placing is a fight.** The piece rides the crosshair of the flying camera (`decorTool.js` frame loop), turns in
   15° key steps (1° with Shift), and numpad nudges add a world-axis offset (`decorPlacer.js` `nudge`, capped at 4 m)
   picked from the camera's facing. Looking around drags the piece, and a nudge goes whichever world axis is nearest
   where you look.

The owner also liked the procedural royal pieces (`src/world/royalDecorModels.js`) and wants more of that kind of
furniture, and wants the whole build tool to feel more "fantasy".

## Goals

- Every piece a player can place in a home, yard, caravan or guild hall has a **real name** ("Stone hearth",
  "Oak armchair") and sits in a **room-style group** (Seating, Tables, Hearths and fires…). Typing "fire" finds the
  fireplace.
- The build menu leads with those groups and tells more about each piece: its size in metres, price, and whether it
  gives light, holds things, or is a crafting station.
- Placing works as **aim, click, drag** (chosen by the owner): aim and click to drop as today; the piece is then held
  under a gizmo, the camera stops following the mouse and a cursor appears; drag gold arrows to slide, a violet ring to
  turn, a handle to raise; hold right mouse to look around; Place (or E/Enter) to set it.
- The gizmo is painted in fantasy colours (glowing gold, violet, teal, rune-like), not editor red/green/blue.
- A new set of procedural furniture pieces, and the five royal pieces available in homes too.

## Non-goals

- No change to prices, the decor law, the relay or the account service. Names and groups are client-only: `kind`
  never leaves the client (`net/decorLaw.js` stores model/flat/pos/rot/scale/light/storage/paid only).
- No change to how placed pieces are saved: renaming a catalogue entry renames nothing stored (a placed piece's name
  comes from the catalogue at runtime, except `fixedName` pieces and the player's own renames, which stay).
- No rewrite of build mode into a strategy-game camera (the "always a cursor" option was turned down).
- No change to the POI editor; it keeps its own colours and keys.

## Anti-goals (would be a failure even if it works)

- Names that are wrong or vague. A name must say what the thing is to someone looking at it; "Wooden object 3" is no
  better than today. Where two pieces look alike they get a telling word ("Oak table, long" / "Oak table, round").
- A gizmo that makes the quick case slower. E while aiming must still place in one press, as today.
- Breaking touch/phone building (`createDecorBar` buttons, `touch` mode) or controller play.

## Approaches considered

**Names and groups**

- *A. Hand-name every piece from pictures (chosen).* Render a picture of every catalogue piece (models and flats),
  look at them in contact sheets, and write a name and a group for each into one data table. Accurate; one-time work;
  the table is reviewable in a diff.
- *B. Guess names from where pieces appear* (which building type, neighbours). Cheap but produces "Tavern piece 4" —
  the same problem with a new word.
- *C. Let players rename catalogue entries.* Pushes the work onto players and every player sees different names.

**Gizmo** (the owner picked 1)

1. *Aim, click, drag (chosen).* Keep today's drop; after it, free the cursor and hold the piece under the gizmo.
   Replaces nudging and key-turning, the part that fights.
2. *Always a cursor.* Strategy-game build camera. Smoother for long sessions but a much bigger rewrite and changes how
   flying the room feels.

**Gizmo code:** reuse the POI editor's gizmo rather than write a new one: `poi/poiGizmo.js` (drag maths, snapping),
`poi/poiGizmoLook.js` (`gizmoParts`, `pickGizmo`, `gizmoDraw`, colours passed in), `poi/poiGizmoBox.js`, and the
renderer `render/poiGizmoPass.js`, with `player/pointerLock.js` (`releaseLook`, `requestLook`, `setCursorActive`) for
the cursor, as `poi/poiEditorMount.js` wires them.

## The design

### 1. Names and groups

- A new data module, `src/homes/decorNames.js`: one table keyed by catalogue key (`m<model>` / `f<archive>.<record>`)
  giving `{ name, group }`. Hand-written from pictures. It covers every key the scanned catalogue can offer in a
  home/yard/caravan/hall — room furniture, room flats, street pieces offered in yards, dungeon furnishings, nature —
  plus the procedural pieces.
- `decorCatalogue()` takes the name and group from the table first; anything missing falls back to today's numbered
  name and a group derived from `kind`, so a key the table lacks (a mod piece, a new ARENA2 record) still works.
  Duplicate names inside a group still get " 2", " 3".
- `kind` stays as it is (it drives storage, doors, outdoors, nature and other rules). `group` is a new, display-only
  field.
- **Groups**, in menu order (final list is the builder's call after seeing the pictures, but in this spirit):
  Seating · Tables · Beds · Storage · Shelves and books · Hearths and fires · Lights · Kitchen and food ·
  Wall hangings · Rugs and floor · Altars and shrines · Arms and armor · Treasure and trinkets · Clothing ·
  Plants · Outdoors · Dungeon · Doors · Crafting stations · Vendors · Mod furnishings · Odds and ends.
- The pictures: a tool renders every catalogue piece to labelled contact sheets (key under each picture) so names can
  be written by looking. Flats are decoded straight from the TEXTURE files; models are drawn by the game's own renderer
  in the browser preview (the game boots with ARENA2 on this PC, see the owner's notes) or an offline rasteriser —
  builder's call. The sheets are working files, not committed.
- Names go through the same translation path as other catalogue words (`localizedStrings` / `t()` with
  `locales/en/Port_Strings.csv`), so other languages can follow later.

### 2. The build menu

- The Catalog tab leads with the **groups** as a column (or a row of chips on a phone), each with a small icon and a
  count; "All" first, then the groups that have anything offered in this room. The old **Type** chips go away; the
  **Size** chips move into "More filters" with Sort and Show only.
- Search matches name, group and a few synonyms per piece where useful (a fireplace also answers "hearth").
- Each catalogue card shows: name, group, size as width × depth × height in metres (from the measured box the scan
  already takes), price, and badges for gives light / holds things / crafting station / free.
- Favourites, the hotbar, the room/yard/hall rules (`decorRoomEntries`) and the other tabs (In this room, Built in,
  Your things, Rent, Paint) keep working as now.

### 3. The gizmo: aim, click, drag

- **Aim.** Unchanged: pick a piece, it follows the crosshair.
- **Two ways out of aiming** (owner's decision): **E / Interact places at once**, exactly as today, so a quick
  placement stays one press. **Left click drops and holds** the piece under the gizmo for fine adjustment. Hints on
  the bar say both.
- **Hold.** After a left-click drop the piece is *held*: the camera stops following the mouse, a cursor appears, the gizmo is
  drawn on the piece. The piece is not yet placed (nothing paid, nothing sent) until Place.
  - Gold arrows: slide along the room's two floor axes; a gold square between them: slide freely on the floor.
  - Teal arrow up: raise and lower (within today's raise limits).
  - Violet ring: turn around the vertical axis.
  - A small rune handle: grow and shrink (not shown for figures, which cannot be resized).
  - Drag on the piece itself (not a handle): slide it on the floor under the cursor.
  - Hold **right mouse**: look around (cursor hidden while held); release to get the cursor back. Fly keys still move.
  - **Snap** (the existing grid toggle, `/`): moves snap to 0.25 m, turns to 15°, sizes to 10%. **Shift** while
    dragging: fine (no snap). A small readout near the cursor shows the distance or angle being dragged.
  - **Place** (E / Interact / Enter, or the Place button) places it as today, through the same commit path and price.
    **Escape** / Back returns to aiming with the same piece. Clicking empty floor while held moves the piece there.
- **Gamepad** (builder's call, recorded here): on a pad there is no held state; a drop places at once as today, and
  the pad keeps its current turn/raise bindings. The gizmo is a mouse and touch feature.
- **Wall-hung and mounted pieces** (pictures, banners: `entry.mount`) get only what they can use: slide along the wall
  and raise, turn in the wall's plane. Doors keep their current flip behaviour.
- **Moving an already placed piece** (Move in the panel) opens it straight into the held state.
- **Keys stay** as a fallback (turn keys, numpad nudge, raise/lower, -/=), and touch keeps its on-screen buttons;
  on touch the gizmo handles can be dragged with a finger.
- **Collision:** a slide stops where the piece meets a wall, as today's nudge does (`nudgePiece` raycasts the room).
- **Look — fantasy palette.** Gold `#f2c46b` (floor arrows, matching the menu's gold), violet `#b48cff` (turn ring),
  teal `#5fe0c8` (raise), soft rose-gold for size; the hovered handle glows brighter and grows; a faint rune circle on
  the floor under the piece shows its footprint. Colours go through the pass's existing `colors` map and stay under
  the no-bloom cap.

### 4. New procedural pieces

- The five royal pieces (desk, bookcase, telescope, tapestry, chaise) become available in homes, not only in the
  Royal Caravan (drop the `royal` room gate). Builder's call, recorded here: they keep their names ("Royal
  Bookcase"…) and their own `nameKey`s, stay free in the Royal Caravan as now, and cost a normal size-based price
  everywhere else; they get a group in `decorNames.js` like the rest.
- A new set built the same way (code-built meshes, painted textures, registered as custom models, listed through
  `decorScan.js`), proposed, aimed at a cosy fantasy home and the owner's "reading corner by the fireplace":
  1. Stone hearth with a fire (gives light, flickers)
  2. Padded armchair
  3. Round table
  4. Woven rug, two patterns
  5. Wall shelf with jars and bottles
  6. Standing candelabra (gives light)
  7. Canopy bed (is a bed)
  8. Potted fern
  9. Reading lectern with an open book
  10. Painted wardrobe (holds things)
  11. Hanging banner (wall piece)
  12. Footstool
- Each piece is named and grouped in `decorNames.js` like the rest. The builder may adjust the list to what reads best
  at Daggerfall's scale and texture style.

## Constraints

- Project rules (`CLAUDE.md`): new subsystems in their own modules wired by the existing hosts; keep host files small
  and pass `node tools/worldBudgetCheck.mjs` (`decorTool.js` is already 2,260 lines: the held/gizmo state goes in a
  new module, e.g. `src/homes/decorGizmo.js`); a `CHANGELOG.md` line in plain words; a codex card (≤ 250 words) for
  the new names table and the gizmo; `npm run check` before a push; test in the browser.
- On this Windows PC `npm run build` hits EMFILE and `codex:check` trips on CRLF; final checks belong on the Linux
  box.
- Work lands on `feat/build-gizmo`; nothing merges to `main` unattended.

## Left to the builder

- The exact group list and icons, after seeing the pictures.
- How the contact sheets are rendered.
- Synonyms per piece.
- The procedural pieces' exact shapes, textures, sizes and prices, within the list's spirit.
- The readout's wording and the exact handle sizes.
- Splitting the work into reviewable commits (suggested: names and groups → menu → gizmo → new pieces).
