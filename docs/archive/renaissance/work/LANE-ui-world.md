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

Final run on this branch: every check above ok, 0 page errors. The probe's own boot check failed in that run (`.hud`
is fixed, so its offsetParent is null); it now waits on the HUD's client rects, not yet run since that change.
`npm run check` 2026-12-17: 3503 tests, 3503 pass, 0 skipped, build ok.

Not covered by the probe: the event board (Equal), chat, social and conversations, which need the online world or
someone to talk to.

## Extra item: the validation lane's readability findings, checked on this branch (which has R1)

| Finding | On this branch | Evidence |
|---|---|---|
| Reduced motion does not stop the camera kick | Covered by R1: every shake and weapon kick goes through `betterAmbience` `shakeOnce`, which returns early; technique and combat-feel kicks stop in `kickFx` | `tools/reducedMotion.test.mjs` "stops shakes, kicks and recoil" |
| ... nor the shield recoil | **Was not covered** (R1 stopped the camera recoil, not the shield widget's jolt, on by default since F4). Fixed: `shieldWidget.js` plays the block's sound and does not move the shield | new test in `tools/reducedMotion.test.mjs` (mutation caught) |
| ... nor shakes | Covered by R1 (`shakeOnce`) | same test |
| ... nor the damage flash | By design the flash belongs to Screen flashes, not Reduced motion. Now Reduced motion caps Screen flashes Full at Reduced (dim flash, at most 1 flicker reversal a second); Off still draws none | new test (mutation caught); the setting's note says so |
| The HUD CSS reads only the OS setting | Covered by R1: the motion mirror copies every reduced-motion rule under the in-game switch | `tools/reducedMotion.test.mjs` mirror test; `tools/hudReadProbe.mjs` in the browser |
| No Screen flashes setting | Covered by R1 (Settings, Accessibility) | `tools/reducedMotion.test.mjs` |
| Near-death flicker about 8.6 Hz full screen | Full (the default) is still Daggerfall Unity's flicker, measured at 15.7 reversals a second (about 7.8 Hz). Off draws nothing; Reduced, and now Full under Reduced motion, 1 reversal a second | flicker-rate tests in `tools/reducedMotion.test.mjs` |
| Three low-health thresholds | **Partly covered**: R1 joined the bar and the hurt edge at 30%, but the flicker still started at 40%. Fixed: one `LOW_HEALTH_SHARE` (0.3) for bar, edge and the slow flicker; 20% stays the near-death tier | `tools/reducedMotion.test.mjs` one-line test (mutation caught) |
| Fatigue and magicka drain numbers differ by colour only | **Was not covered.** Fixed: `foeDamageText` says "7 fatigue", "9 magicka"; health stays a bare number | `tools/spellDefenseFeedback.test.mjs` (mutation caught) |

Open question for the owner: Screen flashes defaults to Full, so a player who has changed nothing still gets the
classic flicker at about 7.8 Hz below 30% health (above the 3 Hz guideline). Recommendation: default to Reduced; it
changes Daggerfall Unity's look, so it is the owner's call.

Also found: `tools/cavernField.test.mjs` "a million samples" has a raw 1500 ms wall-clock ceiling without the
`workClock` yardstick (T2). It failed once at 1553 ms while a browser probe ran beside the suite, and passes alone in
343 ms. Not touched here.
