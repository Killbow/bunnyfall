# UI unification: tracker

The working record of the interface unification (branch `feat/ui-unification`). Read this first after a break: it holds
the goal, what the audit found, the decisions, each interface's status and what is next. The lasting developer guide is
`docs/UI.md`; this file is the project log and may be deleted once the work has merged and settled.

## Goal

One interface, four themes. The four "UI Overhaul" options (Classic, Enhanced Plus, GrimoireUI, Bunnyfall Grimoire)
become four visual themes of one canonical interface. One source of truth for the active theme, shared components,
no per-window look decisions, the staff panel and newer features included. Then a beautification and usability pass, the
in-game reference brought up to date, docs and safeguards.

## What the audit found (2026-12-03)

### How a look was chosen before

| Option | Stored as | Rendering |
|---|---|---|
| Classic | `skin: 'classic'`, `uiPack: 'none'` | 320x200 canvas windows (`nativePanel.js`), canvas HUD |
| GrimoireUI | `skin: 'classic'`, `uiPack: 'grimoire'` | the same canvas windows with the pack's PNGs and font |
| Enhanced Plus | `skin: 'enhanced'`, `plusDress: 'none'`, colour in `plusTheme` | DOM, `ENHANCED_CSS` + `PLUS_CSS` |
| Bunnyfall Grimoire | `skin: 'enhanced'`, `plusDress: 'grimoire'` (the default for a new player) | DOM, plus `grimoireDress.js` |

Three prefs, three readers of the dress (`plusDress()`, `overhauls.dressWorn`, `html[data-plus-dress]`), a URL override
for each, and a page reload to switch.

### Root causes of mismatched windows

1. **Opt-in by central selector lists.** The stone frame, the colour themes and the Grimoire dress reach a window only
   if its selectors were added by hand to `FRAME_ROLES` (`enhancedFrame.js`) and so to `INK_ROOTS`/`WOOD_ROOTS`. A new
   window that was not added got no frame, no colour theme and no parchment.
2. **142 files inject their own `<style>`**, most with hardcoded colours and fonts, so they ignore every look.
3. **The Enhanced base sheet is on the page under the Classic skin**, without the Plus layer, theme or dress: about 60
   DOM windows call `injectEnhancedStyle()` with no skin check, so Classic and GrimoireUI players saw half-dressed
   dark windows. Around 15 windows carry a private "classic dress" (`scopeRules(frameCss())`) that is really the Plus
   stone frame.
4. **The Grimoire dress repaints other people's CSS at runtime**: it reads every `<style>` on the page, rewrites each
   colour for parchment or wood and re-emits it (`reink`, `inkCss`), driven by a MutationObserver and a 2 second poll.
   A sheet edited without changing length is never re-inked, inline styles never are, the HUD is skipped.
5. **Order and specificity wars**: `dagger-ui-calm`, `dfo-text-font` (`!important` on every element) and the Grimoire
   sheets depend on append order; theme rules had to be restated at higher specificity (the `PLUS2c`/`PLUS4`/`PLUS6`
   notes).
6. **Contradictory defaults**: `PREF_DEFAULTS.plusDress` was `'grimoire'` while the panel built Enhanced Plus with
   `dress: 'none'` and invalid values fell to `'none'`. Values equal to the default are not stored, so changing a
   default would silently move players.
7. **The skin gated gameplay, not only looks.** About 40 `isEnhanced()` branches switch behaviour: weather events,
   living world, parkour, forests, town layout and its collision solids, medium dungeons, horse care, wagon upkeep,
   wilderness camps, first-person overworld travel, the ship's helm, the saddle panel, quest guidance, the hotbar's
   keys, HUD arranging, the held map and 3D world map.
8. **The staff panel is a separate page** (`staff.html` in an iframe from `staffDock.js`) with its own slate-and-gold
   system-ui sheet. Staff and dev surfaces used four unrelated palettes (panel, dock frame, cyan pixel overlays for
   tags/follow bar/flat map, brown system-ui POI docks). Many dangerous acts used the browser's `confirm()`.

### Rendering technologies

- **DOM** (the canonical one): everything `enhanced*.js`, every newer feature window, the HUD (`enhancedHud.js`).
- **Canvas, 320x200** through the WebGL renderer: the classic windows. Many DOM windows are a second face over the same
  window model (`enhancedPorts.js enhancedWindow(win, kind)`: guild, coven, bank, transport, daedra, potion/item/spell
  maker, spell shop; also talk, book, death, level up, message/yes-no/input boxes, list picker).
- **Canvas only, in every look**: bard performance, court and prison, the travel and teleport pop-ups, the video player.

### The in-game reference

There is no window named "Codex" that explains mechanics. Player-facing "Codex" is the loot collection log
(`items/lootCodex.js`, Collections > Codex, the Reforge's Codex page). The reference players read is **Tutorials**
(`src/ui/tutorialCatalogue.js`, 81 hand-written pages in 14 groups, searchable, in the menu and pause menu), plus the
data-built ability list (`abilityCodex.js`), the specialization guide and the website's `guide/index.html`.
Gaps found: 3 pages for switched-off content (Sky-Ketch, Abyss, Dagon's Breach); loot tiers list 4 of 7; nothing on
imbue/imprint/scry/lift curse, smith upgrades, mines, the account vault, the market and stalls, Company halls,
territories, charters, garrisons, farms, the Honor Shop, decor and camps, tavern service, elite dungeons, Starfall,
Engine Fall, the sea serpent, the Royal Caravan, roleplay tools, controller and accessibility. Most numbers are typed
into prose rather than read from the law modules.

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | The DOM interface is the one canonical interface. The classic canvas windows and canvas HUD are retired; **Classic** and **GrimoireUI** become DOM themes. | "One implementation per window" cannot hold with two renderers. DOM is the one every newer feature already uses, and the only one with controller, touch and scaling support. |
| D2 | One pref, `interfaceTheme`: `classic`, `enhanced`, `grimoire`, `bunnyfall-grimoire`. Default `bunnyfall-grimoire` (what a new player already saw). Old `skin`/`uiPack`/`plusDress` are migrated once (prefs shelf rev 3) and removed. | Single source of truth; keeps every player on the nearest look. |
| D3 | A theme is data: semantic tokens, fonts, optional art and a scoped decoration sheet. Components read tokens only. Surfaces re-declare the text tokens for their subtree (page ink inside a window, light lettering on a button), which replaces Grimoire's runtime repainting. | CSS does the job the observer and re-inker did, with no timing. |
| D4 | Role classes (`ui-window`, `ui-panel`, `ui-btn`, ...) are the way a new window joins the look. The old selector lists become a frozen legacy list in one file; a check fails if it grows. | Removes root cause 1 without touching 500 files at once. |
| D5 | Gameplay switches leave the theme. Every behaviour that was gated on the skin is now governed by its own Features switch alone. | A theme must never change what a player can do. Online play already forced these on. |
| D6 | The remaining canvas-only windows (bard performance, court, prison, travel pop-ups, video) stay canvas and read the theme through one hook: Grimoire themes give them the pack's art, the others the game's own. | Documented rendering adapter; they have no DOM twin and work in every theme. |
| D7 | The reference players read stays **Tutorials**, under that name; the loot log keeps the name Codex. The catalogue is extended and corrected rather than a second reference built. | Respects what exists; "Codex" already means something else to players. |
| D8 | The staff panel stays its own page (it must also open in its own window) but loads the shared tokens and kit sheet and follows the game's active theme, live. | Same components and tokens, no second design language, no change to permissions. |
| D9 | Theme switching is live, no reload. | Requirement; the reload existed only because sheets and cursors were decided once at boot. |
| D10 | A theme paints and never moves or resizes a piece. Layout lives in theme-neutral sheets; a layout a player may want either way is its own setting (the inventory: Centered or Side by side). | The owner, 2026-12-03: "buttons move around in different modes, this is not what I expected." The even button bars the Grimoire had became every theme's arrangement. |

## Status

Stages: A discovery, B design, C foundation, D migration and polish, E reference and docs, F legacy removal, G review.

- [x] A. Audit (six parallel read-only audits) and baseline screenshots of the four looks
- [x] C. Foundation: theme manager, tokens, the one-time move from the old prefs, kit, layer stack, motion
- [x] Themes: four definitions, the live picker under Overhauls
- [x] Skin collapse: `isEnhanced()` gone, every door opens the one window, gameplay switches left the theme
- [x] Sheets onto tokens for the tones a theme owns; the staff panel wears the theme
- [x] Reference (Tutorials) update
- [x] Checks and tests: `tools/uiCheck.mjs`, `uiTheme`, `uiKit`, `uiLayout`, `guidePages`
- [x] Docs: `docs/UI.md`, the card `interface-themes-and-kit`, the changelog
- [x] Owner's first review (2026-12-03): layout out of the themes, the inventory layout choice, and the windows below
- [ ] Legacy removal: partly. The counts in `tools/uiCheck.baseline.json` are what is left (see `docs/UI.md`)
- [ ] The Grimoire dress still lays out the level-up page, the spellbook, the book spreads, the talk topics, and the
      rest scroll
- [ ] Bespoke redesigns (banking, housing, dialogue) were not done: those windows are on the tokens, not redrawn
- [ ] About 34 reference cards still say a behavior is gated on the old skin (the card `interface-themes-and-kit`
      flags this as a trap)

## Interfaces

"Seen" means looked at in a browser on the dev server, offline. "Harness" means the real component was opened with
sample data because the feature needs the online servers. "Not seen" means the code was changed and tested by the
checks only.

| Interface | State | Looked at |
|---|---|---|
| Theme picker (Overhauls) | Kit, live previews | Seen, four themes |
| Inventory | Tokens; layout is the player's choice | Seen, four themes, both layouts |
| Character sheet, Stats page | Tokens; even button rows in every theme | Seen, four themes |
| HUD | Tokens | Seen, Classic, Enhanced Plus, Bunnyfall Grimoire |
| Confirm, notice, and prompt dialogs | Kit (no browser boxes) | Seen |
| Main menu, offline level | Tokens and kit buttons | Seen, Enhanced Plus and Bunnyfall Grimoire |
| Opening gate (Begin, Skip intro) | Kit buttons, token background | Seen, Classic, Enhanced Plus, Bunnyfall Grimoire |
| Notices of the Realm | Kit window | Harness, four themes |
| Account window (signed out, create account) | Tokens; compact presses, taller window | Seen, Enhanced Plus and Bunnyfall Grimoire. The signed-in profile was not seen |
| Name screen | Kit window | Seen, Enhanced Plus and GrimoireUI |
| Looks window | Kit roles | Seen, Enhanced Plus, GrimoireUI, Bunnyfall Grimoire |
| Roleplay tab | Compact layout, kit inputs | Seen, Enhanced Plus and Bunnyfall Grimoire |
| Chat (Grimoire readability) | Dress rules | Harness, Bunnyfall Grimoire |
| Company window | Tokens; page ink in the Grimoire | Harness, Bunnyfall Grimoire, the "no company" state only |
| Crafting window, workshop, kitchen | Kit roles through `dress()`, tokens | Not seen (needs the online profession provider) |
| Main-menu paperdoll panel, Paperdoll online | Kit roles | Not seen (needs a signed-in session) |
| Staff panel | Wears the theme and the kit sheet | Sign-in page seen, three themes; signed-in pages not seen |
| In-game staff dock, writing-desk dialogs | Tokens | Not seen |
| Bank, housing, dialogue, guild halls, spell and item makers | One implementation, tokens | Not seen one by one in this pass |
| Canvas-only windows (bard, court, prison, travel pop-ups, video) | Unchanged; read the theme through `activeUiPack()` | Not seen |
| Merchant's Counter haggle window (`ui/counterWindow.js`) | Kit window through `ui/counterShell.js`; tokens, layout written on the pieces | Harness (`tools/counterUiProbe.mjs`), four themes, 1100 and 390 px |
| Merchants' League clerk (`ui/counterClerkWindow.js`) | Kit window through `ui/counterShell.js`; kit rows and buttons | Harness, four themes, 1100 and 390 px |
| Decorator's League pieces tab | The decorator's own sheet, laid out as the Honor Shop tab | Harness, four themes, 1100 and 390 px |
| Counter rows elsewhere (the trader's shop choice, the League hall's C, the sale and transfer warnings) | The game's own choice window (`ChoiceWindow`) | The trader's shop rows only (probe). The League hall's C and the sale and transfer warnings were not seen |

The kit's `.ui-layer` gives its one row the layer's own height, so a window taller than the screen scrolls in its body instead of running off the bottom. This touches every kit window: Notices of the Realm, the name screen, the dialogs and the counter's windows (probe: counter windows only).

Screenshots are in `docs/archive/ui-unification/shots/` (`before-*` are the baseline).

## Test results (2026-12-03, Windows dev PC)

| Check | Result |
|---|---|
| `npx eslint src tools --quiet` | Pass |
| `npm run types` | Pass |
| `node tools/worldBudgetCheck.mjs` | Pass |
| `node tools/routesCheck.mjs` | Pass (386 routes, 520 client paths) |
| `node tools/uiCheck.mjs` | Pass (literal colours 3921, style sites 155, legacy names 1101, raw z-index 280, round corners 401) |
| `node --test` on `uiLayout`, `uiTheme`, `uiKit`, `guidePages`, `tavernServiceHud`, `skinLooksPanel` | 46 pass, 0 fail |
| `npm run build`, `npm run codex:check` | Not usable on this PC (EMFILE on the build, CRLF on every card). CI runs them |
| Playwright probes (`tools/*Probe.mjs`) | Not run |
