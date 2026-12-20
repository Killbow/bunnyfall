// The inventory's arrangement. It is the player's choice and the same in every theme: a theme paints the pack, it
// never moves a piece of it (docs/UI.md).
//   centered   the jewelry down the left, the body in the middle, the goods on the right, the tabs across the top
//   side       the body and what it wears on the left, the tabs and the goods on the right
import { getPref, setPref } from './uiPrefs.js';

export const PACK_LAYOUT_PREF = 'packLayout';
export const PACK_LAYOUTS = Object.freeze(['centered', 'side']);
export const DEFAULT_PACK_LAYOUT = 'centered';

export const cleanPackLayout = (id) => (PACK_LAYOUTS.includes(id) ? id : null);
export const packLayout = () => cleanPackLayout(getPref(PACK_LAYOUT_PREF)) ?? DEFAULT_PACK_LAYOUT;

// Writes the choice to the page. Safe to call again and again.
export function applyPackLayout(doc = globalThis.document) {
  const root = doc?.documentElement;
  if (root?.dataset && root.dataset.packLayout !== packLayout()) root.dataset.packLayout = packLayout();
}

export function setPackLayout(id, doc = globalThis.document) {
  if (!cleanPackLayout(id)) return false;
  setPref(PACK_LAYOUT_PREF, id);
  applyPackLayout(doc);
  return true;
}

const L = ':root[data-pack-layout="centered"]';
// Build only: no tone is written here. Wide screens; a phone keeps the stacked pack in either choice.
export const PACK_LAYOUT_CSS = `
/* PACK-FIND (ui/packView.js): the search and sort over the pack's own list stay at the top while the goods scroll under
   them; the kit's input dresses both, so each theme paints them as its other fields. */
.pack-shell .packfind { position: sticky; top: 0; z-index: 4; display: flex; gap: 6px; padding: 0 0 8px; background: inherit; }
.pack-shell .packfind .packsearch { flex: 1 1 auto; min-width: 0; min-height: 32px; font-size: var(--ui-fs-sm, 14px); }
.pack-shell .packfind .packsort { flex: 0 0 auto; width: auto; min-height: 32px; font-size: var(--ui-fs-sm, 14px); }
.pack-shell .pack-dock .packcol > .ui-empty { flex: 1 0 100%; }
/* PACK-LAYOUT (ui/packLayout.js): the centered pack, in every theme. */
@media (min-width: 1000px) {
  ${L} .pack-shell .pack { display: grid; grid-template-columns: 132px minmax(0, 1fr) minmax(230px, 290px);
    grid-template-rows: auto minmax(0, 1fr); grid-template-areas: "tabs tabs tabs" "shelf doll list"; gap: 10px 12px; padding: 8px 14px 10px; }
  ${L} .pack-shell .pack-main, ${L} .pack-shell .charcol, ${L} .pack-shell .pack-dock { display: contents; }
  ${L} .pack-shell .packcats { grid-area: tabs; padding: 0; border: 0; overflow: visible; }
  ${L} .pack-shell .pack-dock .packcats .packtabs, ${L} .pack-shell .packtabs { display: grid; grid-template-columns: repeat(9, minmax(0, 1fr)); gap: 4px; }
  ${L} .pack-shell .pack-dock .packtab { min-height: 30px; padding: 2px 6px; justify-content: center; font-size: 13px; }
  ${L} .pack-shell .equipped { grid-area: doll; min-height: 0; padding: 10px; }
  /* PACK-ROOM: the figure stands at most 210px wide, so each flank's slot names stay whole words. */
  ${L} .pack-shell .wornmap-doll.hasart { max-width: 210px; }
  ${L} .pack-shell .wornshelf { grid-area: shelf; flex-direction: column; justify-content: space-between; margin: 0; }
  ${L} .pack-shell .shelfgrp { flex: 0 0 auto; gap: 2px; }
  ${L} .pack-shell .shelflabel { font-size: var(--ui-fs-sm, 14px); line-height: 17px; }
  /* BELT-LANTERN: each socket is the column's height shared among the groups drawn (--shelf-n) less their names, never
     past 56px, so the column never runs under the band at any window's height. */
  ${L} .pack-shell .wornshelf { container-type: size; gap: 2px; padding: 2px 0; }
  ${L} .pack-shell .wornshelf { --sock: min(56px, calc((100cqh - var(--shelf-n, 6) * 19px - (var(--shelf-n, 6) - 1) * 2px) / var(--shelf-n, 6))); }
  ${L} .pack-shell .shelfpair { width: auto; max-width: none; grid-template-columns: repeat(2, var(--sock)); justify-content: center; }
  ${L} .pack-shell .shelfpair.shelfone { grid-template-columns: var(--sock); }
  ${L} .pack-shell .wornsock { width: var(--sock); height: var(--sock); max-height: none; aspect-ratio: auto; }
  ${L} .pack-shell .packlists { grid-area: list; min-height: 0; padding: 8px; }
  ${L} .pack-shell .charcol > :not(.equipped):not(.wornshelf), ${L} .pack-shell .pack-dock > :not(.packcats):not(.packlists) { grid-column: 2 / 4; }
  /* SET-ROW: the worn sets' lines are the doll's, a row under the doll alone; the goods run down beside them. */
  ${L} .pack-shell .pack:has(> .pack-main .setstrip, .setstrip) { grid-template-rows: auto minmax(0, 1fr) auto;
    grid-template-areas: "tabs tabs tabs" "shelf doll list" "shelf sets list"; }
  ${L} .pack-shell .charcol > .setstrip { grid-area: sets !important; margin: 0 !important; min-width: 0; }
}
`;
