# The interface

How Bunnyfall's interface is built, and how to add to it. There is one interface. A theme changes how it looks and
nothing else.

## The short version

- **One implementation per window.** Never write a second version of a window for a look.
- **Read tokens, not colours.** New CSS uses `var(--ui-*)` (`src/ui/theme/tokens.js`). It never writes a hex colour,
  a font name, a `z-index` number, or a rounded corner.
- **Build from the kit.** `src/ui/kit/kit.js` has the window, buttons, dialogs, lists, tabs, menus, tips, and toasts.
  A piece that wears a `ui-` role class is dressed by every theme with no further work.
- **A theme is data.** It holds no handlers, no game rules, and no window logic.
- **A theme paints. It never moves or resizes a piece.** Layout lives in theme-neutral sheets and in a window's own
  CSS. A layout a player may want either way is a setting of its own (see "Layout belongs to no theme").
- **Check before a push:** `node tools/uiCheck.mjs` (part of `npm run check`) and
  `node --test tools/uiTheme.test.mjs tools/uiKit.test.mjs tools/uiLayout.test.mjs tools/guidePages.test.mjs`.

## Themes

| Id | Name | Family |
|---|---|---|
| `classic` | Classic | stone |
| `enhanced` | Enhanced Plus | stone, with a palette the player picks |
| `grimoire` | GrimoireUI | parchment, the pack's own choices fixed |
| `bunnyfall-grimoire` | Bunnyfall Grimoire (the default) | parchment |

| File | Holds |
|---|---|
| `src/ui/theme/themeIds.js` | The ids, the default, the pref's name, the move from the old prefs, the address override |
| `src/ui/theme/tokens.js` | Every token's name and what it means |
| `src/ui/theme/themes.js` | The four themes and the palettes: values only. `themeGaps()` lists a theme's holes |
| `src/ui/theme/themeManager.js` | The one keeper: `activeTheme()`, `setTheme(id)`, `applyTheme(doc)`, `onThemeChange(fn)`, `followTheme(doc)` |
| `src/ui/theme/themePicker.js` | The picker in Overhauls, with live previews built from the frame's own rules |

**The source of truth** is the pref `interfaceTheme` in `dagger.ui.v1` (`src/ui/uiPrefs.js`). `main.js` calls
`applyTheme()` before the first window is built. `setTheme(id)` saves the pref, sets `data-ui-theme`, `data-ui-family`,
and `data-ui-palette` on `<html>`, and tells the listeners. Nothing reloads, and no window is rebuilt: every sheet reads
the tokens, so the page repaints itself. An id that is not a theme falls back to the default.

**Old prefs** (`skin`, `uiPack`, `plusDress`) are moved once to `interfaceTheme` by the prefs shelf (revision 3) and
then deleted. Old addresses (`?skin=classic`, `?uipack=grimoire`, `?dress=none`) still open the look they named;
`?theme=<id>` is the address to use now. An address override is not saved.

### Tokens and the three contexts

A token names a meaning (`--ui-text`, `--ui-surface`, `--ui-btn-primary`, `--ui-rarity-rare`, `--ui-health`), never a
look. Colours that carry a game meaning keep that meaning in every theme.

A parchment theme letters dark on a page and light on wood, so the same token has a different value by where a piece
stands. The manager writes three contexts:

1. **Over the world** (the root): a HUD chip, a feed, a tracker. Cream and gold on dark wood (`overWorld`).
2. **On a page**: inside `.ui-window`, `.ui-panel`, `.ui-menu`, `.ui-toast`, or `[data-grim="ink"]`. The theme's own
   `tokens`.
3. **On a control**: inside `.ui-btn`, `.ui-tab`, `.ui-chip`, `.ui-tile`, `.ui-head`, `.ui-foot`, `.ui-slot`, or
   `[data-grim="wood"]`. The theme's `onControl`.

Stone themes have one context. A custom property that reads a token is resolved where it is declared, so a page with
names of its own re-declares them in each context (`contextCss`, used by the staff panel).

### Adding a theme

1. Add the id to `THEME_IDS` in `themeIds.js`.
2. Add its entry to `THEMES` in `themes.js`: `name`, `by`, `blurb`, `family`, `tokens` (every token), `swatches`, and
   `onControl`/`overWorld` if it letters differently off the page.
3. Run `node tools/uiCheck.mjs`. It fails on a missing or unknown token.
4. Look at it: the picker's preview, then the game. A theme needs no code anywhere else.

Do not branch on a theme's id in a window. If a theme needs art or a decoration, it belongs to the theme's family
(`registerDecoration(family, { mount, unmount })`), not to a window.

### Layout belongs to no theme

The owner's rule (2026-12-03): "buttons move around in different modes, this is not what I expected." A sheet keyed on
a theme, family, or dress (`data-ui-theme`, `data-ui-family`, `data-plus-dress`) writes tones, borders, art, and fonts.
It does not write `display`, `grid-template-*`, `order`, `width`, `flex`, or `position`.

| File | Holds |
|---|---|
| `src/ui/actionRows.js` | A bar of two or more buttons (`.acts`, `.sb-acts`, `.px-sheetdoors`) is even columns, in every theme |
| `src/ui/packLayout.js` | The inventory's layout, the player's choice: pref `packLayout` (`centered` or `side`), set under Overhauls, written to `data-pack-layout` on `<html>` |

Both are part of `enhancedPlusStyle.js` and name no theme and no tone (`tools/uiLayout.test.mjs` holds that). To offer
another layout choice, follow `packLayout.js`: a pref, a root attribute, and a sheet keyed on that attribute alone.

### Button weight and the chosen look

The owner's rules (2026-12-10). A window's main action is its one `primary` (`kind: 'primary'`, or `.primary` on an
older window's press) and is the only filled press. A way out or back (Close, Exit, Done, Leave, Cancel, Back, No) is a
plain press, never a primary. A press that costs something is `danger`: in parchment themes a red outline and red word,
no fill. A switch that is on is chosen, not primary: it carries `.on` and `aria-pressed="true"`. Every chosen tab, chip,
segment, filter or switch wears one look per context (`CHOSEN_PAGE` and `CHOSEN_WOOD` in `grimoireDress.js`); stone
themes keep their gold.

Still to move: the Grimoire dress (`src/ui/grimoireDress.js`) keeps layout rules for the level-up page, the spellbook,
the book spreads, and the talk topics' order. Move one into a neutral sheet when you touch its window.

An older window joins the kit without a rewrite by giving its pieces role classes where they are built. The crafting
window does this with one table (`dress()` in `src/ui/craftWindow.js`: `cw-btn` also wears `ui-btn`, and so on), so its
own sheet holds layout alone. The Character Reset window (`src/ui/characterRespecWindow.js`) does the same with
`ROLE` and `dress()` in `el()`; its picked class and skill slots are kit rows with the chosen state.

A look that needs its own art for a window keeps it in the look's dress, not in the window: the Firmament's scroll
tooltips are in `grimoireDress.js`, and its sky asks `themeFamily()` for its palette. The Growth tab still keeps the
Grimoire book spread's layout and the level page's door rule on the dress (still to move).

## The kit

```js
import { openWindow, uiButton, uiList, confirmDialog, toast } from '../ui/kit/kit.js';

const win = openWindow({
  title: t('stall.title', 'Your Stall'),
  body: uiList({ items, render: (it) => uiRow({ label: it.name, value: it.price }), text: (it) => it.name }).node,
  foot: [uiButton({ label: t('stall.close', 'Close'), onPress: () => win.close() }),
    uiButton({ label: t('stall.list', 'List it'), kind: 'primary', onPress: () => api.list(item) })],
});
```

| Need | Use |
|---|---|
| A window over the game | `openWindow` (or `uiWindow` for the DOM alone) |
| A question, a notice, a typed value | `confirmDialog`, `alertDialog`, `promptDialog`. Never the browser's own boxes: lint refuses them |
| A button | `uiButton`. One `primary` a window; `danger` for a press that costs |
| A list with search, sort, filters, and an empty state | `uiList` with `uiRow` |
| Tabs, fields, a select, a checkbox, a bar | `uiTabs`, `uiInput`, `uiField`, `uiSelect`, `uiCheck`, `uiMeter` |
| A hint, a menu, a passing notice | `attachTip`, `openMenu`, `toast` |
| Anything else that stands over the game | `openLayer` (`src/ui/kit/layerStack.js`) |

Rules the kit keeps for you:

- **One request a press.** A promise returned by `onPress` holds the button busy until it settles. Do not show
  success before the server answers: show it when the promise resolves.
- **Escape and the controller's back** close the top layer, once. The pad sends its back press as Escape
  (`ui/menuPad.js`, `ui/gamepadInput.js`), so one handler covers both. A modal layer holds focus and keeps the game's
  keys from the game. Focus returns where it was.
- **Order** comes from the ladder in `src/ui/kit/layers.js` (`hud`, `window`, `modal`, `menu`, `tip`, `toast`,
  `system`). Name a rung, or use `var(--ui-z-*)` in CSS.
- **Motion** comes from `src/ui/kit/motion.js`: `play(el, 'pop')`, or `data-ui-anim`. Durations are tokens. When the
  player or the system asks for reduced motion, they are zero.
- **Words** go through `t('key', 'English')`; then run `node tools/l10nExtract.mjs`.

A window that needs a layout of its own may write CSS for the layout: grid, sizes, gaps. Its colours, fonts, borders,
and states still come from role classes and tokens.

### A page that is not the game

The staff panel (`staff.html`) calls `wearTheme(document)` (`src/tools/staff/theme.js`). A small page with a few kit
pieces, such as `skins.html`, calls `wearKit(document)` (`src/ui/kit/page.js`). Both follow the theme the player
wears, live, through `followTheme`. A screen that stands before the menu (the opening gate, `src/ui/introScreen.js`)
calls `wearKit` too, so the first thing a player sees is in their theme.

## What is still old, and why

The fold put every window on one implementation and on the tokens for the theme's own tones. These remain, counted by
`tools/uiCheck.mjs` so they can only shrink:

| What | Where | Why it is still here |
|---|---|---|
| Selector lists by hand | `FRAME_ROLES` in `src/ui/enhancedFrame.js` | The older windows have no role classes. A new window wears `ui-` classes instead |
| Literal colours | The older feature sheets | Tones outside the theme's palette: art, one-off accents. Move one when you touch its window |
| The Grimoire re-inker | `inkCss` in `src/ui/grimoireDress.js` | Repaints the literal colours above for parchment. It leaves a declaration that reads a token alone, so it shrinks with them |
| The pre-token names | `LEGACY_ALIASES` in `tokens.js` (`--ink`, `--slate`, ...) | Stone themes map them to tokens so the older sheets follow the palette |
| Style elements made by hand | About 150 feature modules | Each injects its own sheet. New code needs none: the kit's sheet is already there |
| Canvas windows | Bard performance, court, prison, travel pop-ups, the video player | Drawn on the game's canvas in every theme. They read the theme through `activeUiPack()` (`src/ui/uiPack.js`) |
| `typeof document` in `src/ui/inventoryDoor.js` | The inventory's door | Headless tests have no page; the game always takes the DOM branch |

`node tools/uiTokenize.mjs --write` moves any tone that has a token onto it, by what the tone is used for. Run it
after bringing in a sheet written with the old tones. To lower a count, fix the code and run
`node tools/uiCheck.mjs --update`.

## Checks

| Check | What it holds |
|---|---|
| `node tools/uiCheck.mjs` | Themes are whole; kit files hold no literal colour; nothing reads the old prefs or calls `isEnhanced()`; every `var(--ui-*)` exists; the counts above do not rise |
| `tools/uiTheme.test.mjs` | Registration, the default, the move from old prefs (run twice, same answer), invalid ids, switching, listeners, the token sheet's contexts |
| `tools/uiKit.test.mjs` | The role table, the ladder, reduced motion, the layer stack's Escape, modal, and cleanup rules, the busy hold, the codemod |
| `tools/uiLayout.test.mjs` | The inventory layout's pref, default, and fallback; the layout sheets name no theme and no tone; the crafting window's role table |
| `tools/guidePages.test.mjs` | The in-game reference: no page for switched-off content, numbers that match the rules |
| ESLint `no-alert` | No `alert`, `confirm`, or `prompt` in `src/` |

## The in-game reference

Players read **Tutorials** (`src/ui/tutorialCatalogue.js`, in the menu and the pause menu). "Codex" in the game is the
loot collection log, a different thing. When a feature changes what a player can do, update its page:

- A page for content behind a switch names it: `content: 'engineFall'`. The page is left out while the switch in
  `src/mods/contentOff.js` is off.
- Read numbers from the rule module (`{ max: CAMPS_MAX }`), never type them into the prose.
- Never describe staff tools, hidden encounter rules, or server settings there.
