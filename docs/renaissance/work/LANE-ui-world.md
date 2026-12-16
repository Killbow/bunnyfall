# Lane ui-world

Branch `claude/lane-ui-world` (from `claude/renaissance-world-loop-ui`). Items U4, W5, W4 rest, R4 rest, U3.

| ID | Status | Evidence and tests | What is left |
|---|---|---|---|
| U4 close stack | done (first step of the design) | `tools/closeStack.test.mjs` (9 tests; 5 mutations caught: no first hearing, no modal swallow, registered windows always on top, tabCloses ignored, toFront not reordering). Browser: `tools/closeStackProbe.mjs` (results below) | Windows still keep their own Escape listeners (69, counted by uiCheck `escapeListeners`, which may only fall). Moving each window's in-window steps into `openLayer` `onClose` is the per-window migration of the design. Chat, social and conversation are online-only or need an NPC, so the probe does not open them |
| W5 discovery store | done | `tools/discoveryStore.test.mjs` (9 tests; 6 mutations caught: old records not folded, no write-back for old clients, restore merging instead of resetting, found POIs always shown, law refusing 'found', no merge by point) | Hideouts are not on the travel, held or 3D maps yet (they stay Land View only). Not seen in a browser |
| W4 rest | done | `tools/landmarkLore.test.mjs` (4 tests; 4 mutations caught) | The five named-place lines use only what the game already says of them; the owner may rewrite them. Not seen in a browser |
| R4 rest | done | `tools/statusReadable.test.mjs` (2 new tests) | Not seen with a real pad or touch screen |
| U3 key | done | `tools/abilitiesKey.test.mjs` (1 new test; mutation caught) | - |

## Notes

- **U4, what changed.** Kit layers and `registerOverlay` windows share one order (`nextOrder`). The layer stack now
  has a first hearing in window capture, installed when `layerStack.js` is first imported; `src/main.js` imports it
  first, so it runs before every window's own listener. A kit layer on top takes Escape and Tab there. A registered
  window on top keeps its own Escape (its in-window steps stay as they were) and takes Tab from the stack. The old
  Tab listener in `enhancedOverlays.js` is gone. Fixed on the way: Tab closed a registered window hidden under a
  modal dialog, and Escape on the name window (escape off) reached the window under it.
- **U4, pad back.** `menuPad.js` and `gamepadInput.js` still send the back as Escape; with the first hearing first in
  order, it follows the same rule, so `closeTop('back')` was not needed.
- **W5, migration.** `Discovery` registers before `Landmarks` and `BestiaryFound` (they import it), so on restore the
  store resets and the old records fold in after it. Saves keep writing the old records from the store.
- **W5, POIs.** `marker.show: 'found'` is new to the law. An older client's POI feed refuses a POI with it (the law
  said boolean), so such a POI does not stand there at all until the client updates. Old saves are unaffected.
- **U3.** Every letter key is taken. The number pad holds the ability keys (Numpad0 Discipline, Numpad1 the hook,
  Numpad7 No Mercy); Numpad2 is free in every default and in the code, so Abilities takes it. A player who already
  uses Numpad2 keeps it (the load's autofill never takes a used key).

## Browser probe (U4)

`ARENA2_PATH=... node tools/closeStackProbe.mjs [shots]` boots a test character in the world (about 15 minutes in
this container's software GL), opens each window family from its key, presses Escape, then opens a kit dialog over
the inventory and over the pause menu and presses Escape twice.

| Check | Before (branch base, clean worktree) | After |
|---|---|---|
| Inventory (F6), character sheet (F5), logbook (L) close on Escape | ok | ok |
| Notebook (N), automap (M), travel map (V), spellbook (Backspace), rest (R), pause menu (Escape) close on Escape | not reached (a probe bug left the pause menu open) | ok |
| Kit dialog over the pause menu: the first Escape closes only the dialog | **fails**: the menu under the dialog closed and the dialog stayed | ok |
| Kit dialog over the inventory: first Escape the dialog, second the inventory | not reached | ok |
| Pad cursor freed (controller look on): the status tiles take tips | (no such gate) | ok (`tips` on, `ending` off) |

Not covered by the probe: the event board (Equal), chat, social and conversations, which need the online world or
someone to talk to.
