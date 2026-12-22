// @ts-check
import { honorArtUrl } from '../homes/honorShopArt.js';
import { HONOR_POINT_MS } from '../party/honorLaw.js';
import { PIXELIFY_FIVE_FACE, PIXEL_FONT_CSS } from './pixelifyFive.js';
import { isTextEntryTarget } from './input.js';
import { registerOverlay } from './enhancedOverlays.js';
import { DECOR_KINDS, DECOR_SIZES, decorSize, filterDecor } from '../homes/decorCatalogue.js';
import { DECOR_GROUPS } from '../homes/decorNames.js';
import { loadDecorFavourites, toggleDecorFavourite } from '../homes/decorFavourites.js';
import { decorRefund, DECOR_FURNITURE_GROUP, DECOR_STATIONS, DECOR_STATION_FEES, DECOR_STATION_NAMES } from '../net/decorLaw.js';
import { forgeOffered, PROF_STATIONS } from './profPages.js';
import { VENDOR_STATION } from '../net/vendorLaw.js';
import { rentRowSub, rentPriceStep, RENT_PRICE_STEPS, RENT_PRICE_FIRST } from '../homes/homeRent.js';
import {
  HOME_LOOK_PARTS, HOME_LOOK_PART_NAMES, HOME_LOOK_CLIMATES, HOME_LOOK_CLIMATE_NAMES, HOME_LOOK_SETS, HOME_LOOK_SET_NAMES, HOME_LOOK_DOOR_KEPT, homeLookOf, homeLookSig,
} from '../net/homeLaw.js';
import { homeLookSwatch } from '../world/homeLook.js';
import { decorIsDoor } from '../homes/decorDoorways.js';
import { DFICON_CSS } from './menuGlyphs.js';
import { t } from './textManager.js';
export const stationsOffered = (trader = true) => DECOR_STATIONS.filter((k) => (k === VENDOR_STATION ? trader && forgeOffered() : !PROF_STATIONS.includes(k) || forgeOffered()));

export const DECOR_STYLE_ID = 'dagger-decor-style';
export const DECOR_CSS = `
${PIXELIFY_FIVE_FACE}
${DFICON_CSS}
.dfdecor-open { position: fixed; right: calc(12px + env(safe-area-inset-right, 0px)); top: 50%; transform: translateY(-50%);
  z-index: 6; display: none; pointer-events: auto; min-height: 32px; padding: 6px 12px; border-radius: 3px;
  border: 1px solid var(--iron, var(--ui-line)); background: var(--ui-surface); color: var(--bone, var(--ui-text));
  ${PIXEL_FONT_CSS} font-size: var(--ui-fs-sm, 14px); cursor: pointer; }
.dfdecor-open[data-up="1"] { display: block; }
.dfdecor-open:hover { border-color: var(--ui-accent); color: var(--ui-mark); }
.dfdecor-open.touch { min-height: 44px; padding: 10px 14px; }
.dfdecor { position: fixed; inset: 0; z-index: 13; display: none; align-items: center; justify-content: center;
  pointer-events: none; ${PIXEL_FONT_CSS} color: var(--bone, var(--ui-text)); }
.dfdecor-access { position: fixed; z-index: 20; left: 50%; top: 18%; width: min(360px, calc(100vw - 24px));
  display: flex; flex-direction: column; gap: 8px; padding: 14px; box-sizing: border-box;
  background: var(--ui-surface); border: 1px solid var(--ui-accent); border-radius: 6px;
  color: var(--bone, var(--ui-text)); pointer-events: auto; }
.dfdecor-access button, .dfdecor-access input { font: inherit; color: inherit; background: var(--ui-btn); border: 1px solid var(--ui-line); padding: 6px 8px; cursor: pointer; }
.dfdecor-access button[data-on="1"] { border-color: var(--ui-accent); color: var(--ui-mark); }
.dfdecor-access input { width: 100%; box-sizing: border-box; cursor: text; }
.dfdecor[data-state="open"] { display: flex; }
.dfdecor-card [hidden] { display: none !important; }
.dfdecor-card { pointer-events: auto; width: min(960px, calc(100vw - 24px)); height: min(720px, calc(100vh - 24px));
  display: flex; flex-direction: column; gap: 8px; box-sizing: border-box; padding: 12px 14px;   /* MENU-ORDER: a column - a hidden row takes no place */
  background: var(--ui-surface); border: 1px solid var(--iron, var(--ui-line)); border-radius: 6px; }
.dfdecor-card > * { flex: none; }   /* MENU-ORDER: only the body gives way to a short screen */
.dfdecor-card[data-mode="room"] .dfdecor-filters, .dfdecor-card[data-mode="room"] .dfdecor-place,
.dfdecor-card[data-mode="room"] .dfdecor-place-row { display: none; }
.dfdecor-card[data-mode="catalogue"] .dfdecor-room-actions { display: none; }
.dfdecor-card[data-mode="own"] .dfdecor-filters, .dfdecor-card[data-mode="own"] .dfdecor-room-actions { display: none; }
.dfdecor-card[data-mode="base"] .dfdecor-filters, .dfdecor-card[data-mode="base"] .dfdecor-place,
.dfdecor-card[data-mode="base"] .dfdecor-place-row,
.dfdecor-card[data-mode="base"] .dfdecor-room-actions, .dfdecor-card:not([data-mode="base"]) .dfdecor-base-actions { display: none; }
.dfdecor-base-actions { display: flex; flex-direction: column; gap: 10px; }
.dfdecor-card[data-mode="rent"] .dfdecor-filters, .dfdecor-card[data-mode="rent"] .dfdecor-place,
.dfdecor-card[data-mode="rent"] .dfdecor-place-row,   /* HOME-RENT */
.dfdecor-card[data-mode="rent"] .dfdecor-room-actions, .dfdecor-card[data-mode="rent"] .dfdecor-base-actions,
.dfdecor-card[data-mode="rent"] .dfdecor-preview, .dfdecor-card:not([data-mode="rent"]) .dfdecor-rent-actions { display: none; }
.dfdecor-rent-actions { display: flex; flex-direction: column; gap: 10px; }
.dfdecor-card[data-yard="1"] .dfdecor-yardless { display: none; }   /* HOME-YARD: nothing held, no light, no craft outside */
.dfdecor-card[data-mode="paint"] .dfdecor-filters, .dfdecor-card[data-mode="paint"] .dfdecor-place,
.dfdecor-card[data-mode="paint"] .dfdecor-place-row,   /* HOME-LOOK */
.dfdecor-card[data-mode="paint"] .dfdecor-room-actions, .dfdecor-card[data-mode="paint"] .dfdecor-base-actions,
.dfdecor-card[data-mode="paint"] .dfdecor-rent-actions, .dfdecor-card:not([data-mode="paint"]) .dfdecor-paint-actions { display: none; }
.dfdecor-paint-actions { display: flex; flex-direction: column; gap: 10px; }
.dfdecor-paint-btns { display: flex; flex-wrap: wrap; gap: 4px; }   /* FB1001 LOOK-BUTTONS: the painter's own row, never the rent's */
.dfdecor-paint-btns[hidden] { display: none; }   /* MENU-ORDER: WAGONS2's caravan hid it by the attribute, which display: flex outweighs */
.dfdecor-card[data-mode="flex"] .dfdecor-filters, .dfdecor-card[data-mode="flex"] .dfdecor-side { display: none; }   /* COUNTER B: a plain list */
.dfdecor-card[data-mode="flex"] .dfdecor-body { grid-template-columns: minmax(0, 1fr); }
.dfdecor-card[data-mode="look"] .dfdecor-room-actions, .dfdecor-card[data-mode="look"] .dfdecor-fg-kinds,
.dfdecor-card[data-mode="look"] .dfdecor-fg-has { display: none; }
.dfdecor-room-actions { display: flex; flex-direction: column; gap: 10px; }
.dfdecor-head { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 6px 12px;
  border-bottom: 1px solid var(--iron, var(--ui-line)); }
/* The window's name and its way out share the first line; the views are the second */
.dfdecor-where { grid-row: 1; grid-column: 1; font-family: var(--ui-font-title); font-size: var(--ui-fs-lg); color: var(--ui-title); }
.dfdecor-head > .dfdecor-close { grid-row: 1; grid-column: 3; margin-left: 0; }
.dfdecor-head > .dfdecor-doors { grid-row: 1; grid-column: 2; }
.dfdecor-head > .dfdecor-tabs { grid-row: 2; grid-column: 1 / -1; }
.dfdecor-where[hidden] { display: none; }
.dfdecor-tip { position: fixed; z-index: 39; transform: translate(-50%, calc(-100% - 6px)); padding: 2px 8px;
  border: 1px solid var(--ui-accent); background: var(--ui-tip); color: var(--bone, var(--ui-text)); font-size: 13px;
  line-height: 1.3; white-space: nowrap; pointer-events: none; }
.dfdecor-tip[hidden] { display: none; }
/* MENU-ORDER: the views are a tab bar of their own (the kit's tabs) - never one more row of filters */
.dfdecor-tabs { gap: 2px; min-width: 0; }
.dfdecor-tab[data-dficon]::before { width: 14px; height: 14px; margin-right: 2px; }
.dfdecor-tab .ui-count { margin-left: 2px; color: inherit; opacity: .8; }
.dfdecor-roomsbar { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.dfdecor-roomsbar:empty { display: none; }
/* MENU-ORDER: every row of choices says what it chooses */
.dfdecor-filters { display: flex; flex-direction: column; gap: 6px; }
.dfdecor-fline { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; }
.dfdecor-fgroup { display: flex; align-items: flex-start; gap: 8px; min-width: 0; }
.dfdecor-fg-search { flex: 1 1 100%; align-items: center; flex-wrap: wrap; }
.dfdecor-fg-kinds { flex: 1 1 100%; }
.dfdecor-flabel, .dfdecor-rooms-label { flex: none; min-width: 4.5em; padding-top: 6px; font-size: var(--ui-fs-xs, 12px); letter-spacing: .06em;
  text-transform: uppercase; color: var(--dim, var(--ui-text-dim)); }
.dfdecor-ftoggle { display: inline-flex; align-items: center; flex: none; }
.dfdecor-filters:not([data-open="1"]) .dfdecor-fline-more { display: none; }
.dfdecor-fg-search > .dfdecor-layout { margin-left: auto; }
.dfdecor-search { flex: 1 1 180px; min-width: 0; min-height: 32px; padding: 3px 8px; box-sizing: border-box; border-radius: 3px;
  border: 1px solid var(--iron, var(--ui-line)); background: var(--ui-input); color: var(--bone, var(--ui-text)); font: inherit; font-size: 15px; }
.dfdecor-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.dfdecor-chip { min-height: 28px; padding: 2px 10px; border-radius: 3px; border: 1px solid var(--iron, var(--ui-line));
  background: transparent; color: var(--dim, var(--ui-text-dim)); font: inherit; font-size: 13px; cursor: pointer; }
.dfdecor-kinds .dfdecor-kicon { padding-left: 6px; padding-right: 6px; }
.dfdecor-kinds .dfdecor-kicon[data-dficon]::before { margin-right: 0; }
.dfdecor-chip[aria-pressed="true"] { color: var(--ui-mark); border-color: var(--ui-accent); background: var(--ui-surface-selected); }
.dfdecor-card > .dfdecor-body { flex: 1 1 auto; }
.dfdecor-body { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 12px; min-height: 0; }
.dfdecor-list { overflow-y: auto; min-height: 0; border: 1px solid var(--iron, var(--ui-line)); border-radius: 3px; contain: layout; }
.dfdecor-row { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; gap: 8px; align-items: center;
  padding: 4px 8px; cursor: pointer; border-bottom: 1px solid var(--ui-line-soft); }
.dfdecor-row:hover { background: var(--ui-surface-hover); }
.dfdecor-row[aria-selected="true"] { background: var(--ui-surface-selected); }
.dfdecor-row.dim .dfdecor-row-price { color: var(--ui-danger); }
.dfdecor-thumb { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; overflow: hidden;
  font-size: 11px; color: var(--dim, var(--ui-text-dim)); border: 1px solid var(--ui-line-soft); border-radius: 2px; }
.dfdecor-thumb img { max-width: 32px; max-height: 32px; image-rendering: pixelated; }
.dfdecor-row-name { font-size: 15px; line-height: 1.3; overflow-wrap: anywhere; }
.dfdecor-row-sub { font-size: var(--ui-fs-xs, 12px); color: var(--dim, var(--ui-text-dim)); line-height: 1.35; }
.dfdecor-row-price { font-size: var(--ui-fs-sm, 14px); font-variant-numeric: lining-nums tabular-nums; white-space: nowrap; color: var(--ui-mark); }
.dfdecor-row-end { display: flex; align-items: center; gap: 6px; }
.dfdecor-marks { display: flex; align-items: stretch; gap: 4px; }
.dfdecor-mark { min-height: 24px; padding: 2px 8px; font-size: var(--ui-fs-xs, 12px); line-height: 1.15; }
.dfdecor-mark[aria-pressed="true"] { background: var(--ui-accent); color: var(--ui-on-accent); }
.dfdecor-place-row { display: flex; align-items: stretch; gap: 4px; }
.dfdecor-place-row > .dfdecor-place { flex: 1 1 auto; }
.dfdecor-place-row > .dfdecor-mark { flex: 0 0 auto; }
.dfdecor-empty { padding: 16px; font-size: var(--ui-fs-sm, 14px); color: var(--dim, var(--ui-text-dim)); text-align: center; }
.dfdecor-side { display: flex; flex-direction: column; gap: 6px; min-height: 0; overflow-y: auto; contain: layout; }   /* AUDIT HOME-STATIONS S5: six acts on a short screen; contain: a hover's words stay in this column */
.dfdecor-preview { flex: 1 1 auto; min-height: 140px; border: 1px solid var(--iron, var(--ui-line)); border-radius: 3px;
  background: transparent; display: flex; align-items: center; justify-content: center; }
.dfdecor-preview img { max-width: 80%; max-height: 80%; image-rendering: pixelated; }
.dfdecor-preview canvas { display: none; width: 100%; height: 100%; }
.dfdecor-preview[data-model="1"] canvas { display: block; }
.dfdecor-preview[data-model="1"] img { display: none; }
.dfdecor-pick-name { font-size: 18px; overflow-wrap: anywhere; }
.dfdecor-pick-line, .dfdecor-pick-why { font-size: 13px; color: var(--dim, var(--ui-text-dim)); line-height: 1.4; }
.dfdecor-pick-line:empty, .dfdecor-pick-price:empty, .dfdecor-pick-why:empty { display: none; }
.dfdecor-pick-why { color: var(--ui-warn); }
.dfdecor-pick-price { font-size: 15px; font-variant-numeric: lining-nums tabular-nums; color: var(--ui-mark); }
/* MENU-ORDER: a side's presses in groups, each named - what it moves, what it switches, what it costs */
.dfdecor-acts { display: flex; flex-direction: column; gap: 4px; }
.dfdecor-acts-label { font-size: var(--ui-fs-xs, 12px); letter-spacing: .06em; text-transform: uppercase; color: var(--dim, var(--ui-text-dim));
  padding-bottom: 3px; border-bottom: 1px solid var(--ui-line-soft); }
.dfdecor-acts-label:empty { display: none; }
.dfdecor-acts-btns { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 4px; }
.dfdecor-acts-btns:empty { display: none; }
.dfdecor-acts-btns > .dfdecor-btn { min-width: 0; overflow-wrap: anywhere; }
.dfdecor-acts-btns > .dfdecor-btn.flat { grid-column: 1 / -1; }
.dfdecor-btn { min-height: 32px; padding: 4px 14px; border-radius: 3px; border: 1px solid var(--ui-accent); background: var(--ui-btn);
  color: var(--bone, var(--ui-text)); font: inherit; font-size: var(--ui-fs-sm, 14px); cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; text-align: center; }
.dfdecor-btn:hover { background: var(--ui-accent); color: var(--ui-on-accent); }
.dfdecor-btn[disabled] { opacity: .45; cursor: default; background: var(--ui-btn); color: var(--bone, var(--ui-text)); }
.dfdecor-btn.warn:not([disabled]) { border-color: var(--ui-danger); }
.dfdecor-close { margin-left: auto; border-color: var(--iron, var(--ui-line)); background: transparent; }
.dfdecor-foot { display: flex; flex-wrap: wrap; gap: 6px 22px; font-size: 13px; color: var(--dim, var(--ui-text-dim));
  padding-top: 6px; border-top: 1px solid var(--iron, var(--ui-line)); }
.dfdecor-foot > span:empty { display: none; }
.dfdecor-bar { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(12px + env(safe-area-inset-bottom, 0px));
  z-index: 8; display: none; flex-direction: column; gap: 6px; padding: 8px 12px; width: max-content; max-width: min(1120px, calc(100vw - 24px));
  box-sizing: border-box; background: var(--ui-surface); border: 1px solid var(--ui-accent); border-radius: 6px;
  pointer-events: none; ${PIXEL_FONT_CSS} color: var(--bone, var(--ui-text)); }
.dfdecor-bar[data-up="1"] { display: flex; }
.dfdecor-bar-what { font-size: 15px; }
.dfdecor-bar-count { font-size: 13px; color: var(--dim, var(--ui-text-dim)); }
.dfdecor-bar-count:empty { display: none; }
/* MENU-ORDER: the keys a legend - a key's name, then what presses it - never one run-on line */
.dfdecor-bar-keys { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 2px 16px;
  font-size: 13px; color: var(--dim, var(--ui-text-dim)); line-height: 1.4; }
.dfdecor-key b { font-weight: normal; color: var(--bone, var(--ui-text)); }
.dfdecor-bar[data-keys="0"] .dfdecor-bar-keys { display: none; }
.dfdecor-bar-why { font-size: 13px; color: var(--ui-warn); }
.dfdecor-bar-why:empty { display: none; }
.dfdecor-bar-btns { display: flex; flex-wrap: wrap; gap: 4px; }
.dfdecor-bar-sep { flex: none; width: 1px; align-self: stretch; margin: 2px 4px; background: var(--ui-line); }
.dfdecor-bar .dfdecor-chip, .dfdecor-bar .dfdecor-btn { pointer-events: auto; }
.dfdecor-bar button[hidden] { display: none !important; }   /* CAMP-CONFIRM: a press hidden by the attribute stays hidden - .dfdecor-btn's display: inline-flex outweighed it, so a camp (no draft to confirm) showed a Confirm that did nothing */
.dfdecor-bar.touch .dfdecor-chip, .dfdecor-bar.touch .dfdecor-btn { min-height: 44px; min-width: 44px; touch-action: none; }
.dfdecor-bar.touch { bottom: auto; top: calc(8px + env(safe-area-inset-top, 0px)); max-width: calc(100vw - 272px); }
/* MENU-ORDER: a portrait phone's bar. Clear of the touch layer's top-left presses beside it, a 390px screen gave it 118px -
   a word a line; under them (16px down, 48px tall, ui/touch/touch.js) it has the screen's width */
@media (orientation: portrait) { .dfdecor-bar.touch { top: calc(72px + env(safe-area-inset-top, 0px)); max-width: calc(100vw - 24px); } }
/* The decorator's hotbar wears the character bar's sockets (enhancedHotbar.js .hb). In play it stands in that bar's
   column. With no column it floats where that column sits, above the catalogue, and takes the pointer. */
.hb.hb-decor { z-index: 14; pointer-events: auto; }
.hb.hb-decor.hb-float { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(22px + env(safe-area-inset-bottom, 0px)); }
.hb.hb-decor .hb-slot { pointer-events: auto; cursor: pointer; }
.hb.hb-decor .hb-icon:not([src]) { display: none; }
/* MENU-ORDER: PICTURES BEFORE WORDS. A model has no picture until it turns in the preview: its kind's glyph stands in its
   tile over the letters, which stay for a reader. */
.dfdecor-thumb { position: relative; }
.dfdecor-thumb[data-dficon] { color: transparent; }
.dfdecor-thumb[data-dficon]::before { position: absolute; inset: 0; margin: auto; width: 62%; height: 62%; color: var(--ui-text-dim); }
/* ...and the model's own picture over it once the host has turned it small (decorTool.js modelPicture) */
.dfdecor-thumb img.dfdecor-modelpic { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; max-width: none; max-height: none;
  object-fit: contain; image-rendering: auto; }   /* AUDIT MENU-ORDER U6: over the whole tile - in its flow, the letters it keeps pushed it 7px right and cut it */
.dfdecor-thumb img.dfdecor-modelpic:not([src]) { display: none; }
.dfdecor-row-main { min-width: 0; }
.dfdecor-badges { display: flex; gap: 6px; color: var(--ui-text-dim); }
.dfdecor-badges:empty, .dfdecor-card:not([data-view="grid"]) .dfdecor-badges { display: none; }
.dfdecor-badge::before { margin: 0; }
.dfdecor-layout { flex: none; }
/* the lists as tiles: a picture, its name, its price, its badges */
.dfdecor-card[data-view="grid"] .dfdecor-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(116px, 1fr));
  grid-auto-rows: max-content; gap: 6px; padding: 6px; align-content: start; }
.dfdecor-card[data-view="grid"] .dfdecor-row { display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
  gap: 5px; min-height: 148px; padding: 8px 6px 6px; text-align: center; box-sizing: border-box;
  border: 1px solid var(--ui-line); background: var(--ui-surface-sunk); }
.dfdecor-card[data-view="grid"] .dfdecor-row[aria-selected="true"] { border-color: var(--ui-accent); background: var(--ui-surface-selected); }
.dfdecor-card[data-view="grid"] .dfdecor-thumb { flex: none; width: 76px; height: 76px; border-color: var(--ui-line-soft); background: var(--ui-surface-sunk); }
.dfdecor-card[data-view="grid"] .dfdecor-thumb img { width: 76px; height: 76px; max-width: none; max-height: none; object-fit: contain; }
.dfdecor-card[data-view="grid"] .dfdecor-thumb[data-dficon]::before { width: 46%; height: 46%; }
.dfdecor-card[data-view="grid"] .dfdecor-row-main { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 100%; }
.dfdecor-card[data-view="grid"] .dfdecor-row-name { font-size: 13px; line-height: 1.25; overflow: hidden;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.dfdecor-card[data-view="grid"] .dfdecor-row-sub { display: none; }
.dfdecor-card[data-view="grid"] .dfdecor-row-price { font-size: 13px; }
.dfdecor-card[data-view="grid"] .dfdecor-row-end { flex-direction: column; align-items: stretch; width: 100%; margin-top: auto; gap: 4px; }
.dfdecor-card[data-view="grid"] .dfdecor-row { position: relative; }
.dfdecor-card[data-view="grid"] .dfdecor-marks { position: absolute; top: 4px; right: 4px; width: auto; }
.dfdecor-card[data-view="grid"] .dfdecor-marks > .dfdecor-mark:not(.dfdecor-fav) { display: none; }
.dfdecor-card[data-view="grid"] .dfdecor-marks > .dfdecor-fav { flex-basis: 26px; width: 26px; height: 26px; min-width: 26px; max-width: 26px; min-height: 26px; font-size: var(--ui-fs-sm, 14px); }
.dfdecor-card[data-view="grid"] .dfdecor-marks > .dfdecor-fav[aria-pressed="false"] { opacity: .6; }
.dfdecor-card[data-view="grid"] .dfdecor-row { min-height: 132px; }
.dfdecor-marks > .dfdecor-fav { flex: 0 0 32px; width: 32px; height: 32px; min-width: 32px; max-width: 32px; min-height: 32px;
  padding: 0; aspect-ratio: 1; font-size: var(--ui-fs-md, 16px); line-height: 1; }
.dfdecor-card[data-view="grid"] .dfdecor-empty { grid-column: 1 / -1; }
/* a side's presses as picture tiles - the glyph over its word */
.dfdecor-acts-btns > .dfdecor-btn[data-dficon] { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
  min-height: 52px; min-width: 76px; padding: 5px 8px; font-size: 13px; line-height: 1.2; text-align: center; }
.dfdecor-acts-btns > .dfdecor-btn[data-dficon]::before { width: 20px; height: 20px; margin: 0; }
.dfdecor-acts-btns > .dfdecor-btn.flat[data-dficon] { flex-direction: row; min-height: 36px; gap: 8px; }
.dfdecor-acts-btns > .dfdecor-btn.flat[data-dficon]::before { width: 16px; height: 16px; }
.dfdecor-place[data-dficon]::before { width: 16px; height: 16px; }
.dfdecor-bar [data-dficon]::before { width: 14px; height: 14px; margin-right: 5px; }
.dfdecor-open[data-dficon]::before { width: 16px; height: 16px; }
/* THE HONOR SHOP: what you hold to spend and how it is earned, then each reward as a card with its picture */
.dfdecor-card[data-mode="honor"] .dfdecor-body, .dfdecor-card[data-mode="flex"] .dfdecor-body { grid-template-columns: minmax(0, 1fr); }
.dfdecor-honor { display: flex; flex-direction: column; gap: 12px; padding: 12px; }
.dfdecor-honor-head { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 4px 16px;
  padding: 10px 14px; border: 1px solid var(--ui-line); background: var(--ui-surface-sunk); }
.dfdecor-honor-points { grid-row: 1 / span 2; font-family: var(--ui-font-data); font-size: 40px; line-height: 1; color: var(--ui-mark);
  font-variant-numeric: lining-nums tabular-nums; }
.dfdecor-honor-label { font-family: var(--ui-font-title); font-size: var(--ui-fs-lg); color: var(--ui-title); }
.dfdecor-honor-how { font-size: var(--ui-fs-sm); color: var(--ui-text-dim); line-height: 1.4; }
.dfdecor-honor-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 10px; }
.dfdecor-honor-card { display: grid; grid-template-rows: 112px auto 1fr auto; gap: 6px; padding: 10px; min-width: 0;
  border: 1px solid var(--ui-line); background: var(--ui-surface-sunk); }
.dfdecor-honor-card[data-owned="1"] { border-color: var(--ui-accent); }
.dfdecor-honor-art { position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden;
  border: 1px solid var(--ui-line-soft); background: transparent; }
.dfdecor-honor-art img { max-width: 100%; max-height: 100%; object-fit: contain; image-rendering: pixelated; }
.dfdecor-honor-art[data-dficon]::before { width: 44px; height: 44px; margin: 0; color: var(--ui-text-dim); }
.dfdecor-honor-name { font-size: var(--ui-fs-md); color: var(--ui-text); overflow-wrap: anywhere; }
.dfdecor-honor-what { font-size: var(--ui-fs-sm); color: var(--ui-text-dim); line-height: 1.35; }
.dfdecor-honor-buy { display: flex; flex-direction: column; gap: 4px; }
.dfdecor-honor-state { font-size: var(--ui-fs-sm); font-variant-numeric: lining-nums tabular-nums; color: var(--ui-text-dim); }
.dfdecor-honor-card[data-owned="1"] .dfdecor-honor-state { color: var(--ui-ok); }
.dfdecor-honor-buy > .dfdecor-btn { width: 100%; }
@media (max-width: 640px) { .dfdecor-honor-cards { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); } .dfdecor-honor-points { font-size: 30px; } }
@media (max-height: 480px) { .dfdecor-preview { min-height: 60px; } }   /* AUDIT HOME-STATIONS S5: a landscape phone keeps the acts on the card */
/* MENU-ORDER: a piece's own presses leave its picture smaller - the groups stand on the card, not below it */
.dfdecor-card:not([data-mode="catalogue"]):not([data-mode="look"]):not([data-mode="own"]) .dfdecor-preview { flex: none; min-height: 0; height: 92px; }
@media (max-width: 640px) {
  .dfdecor-body { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; }
  .dfdecor-preview { min-height: 90px; max-height: 120px; }
  /* MENU-ORDER: the list keeps a hand's height; the side below gives way and scrolls */
  .dfdecor-body { display: flex; flex-direction: column; gap: 8px; }
  .dfdecor-list { flex: 1 1 180px; min-height: 150px; }
  .dfdecor-side { flex: 0 1 auto; }
  .dfdecor-preview, .dfdecor-card:not([data-mode="catalogue"]):not([data-mode="look"]):not([data-mode="own"]) .dfdecor-preview { flex: none; min-height: 0; height: 72px; }
  .dfdecor-fgroup > .dfdecor-chips { flex-wrap: nowrap; overflow-x: auto; min-width: 0; }
  .dfdecor-fgroup > .dfdecor-chips > .dfdecor-chip { flex: none; }
  /* MENU-ORDER: a phone's rooms scroll sideways, and its filters fold behind one press, so the list keeps the screen. AUDIT
     MENU-ORDER U11: its views' tabs wrap, as they always did - scrolled, "Your things" and "Built in" stood off the screen */
  .dfdecor-roomsbar { flex-wrap: nowrap; overflow-x: auto; }
  .dfdecor-roomsbar > .dfdecor-chip { flex: none; }
  .dfdecor-bar-keys { grid-template-columns: minmax(0, 1fr); }
  .dfdecor-card[data-view="grid"] .dfdecor-list { grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); }
  .dfdecor-card[data-view="grid"] .dfdecor-row { min-height: 120px; }
  .dfdecor-card[data-view="grid"] .dfdecor-thumb, .dfdecor-card[data-view="grid"] .dfdecor-thumb img { width: 56px; height: 56px; }
}
/* AUDIT MENU-ORDER U1: a short screen - a phone held landscape, as the touch layer asks - folds the filters as a narrow one
   does: every line open left a 390px-high screen's catalogue 36px, and the side's Place below its edge */
@media (max-height: 500px) {
  .dfdecor-fgroup > .dfdecor-chips { flex-wrap: nowrap; overflow-x: auto; min-width: 0; }
  .dfdecor-fgroup > .dfdecor-chips > .dfdecor-chip { flex: none; }
}
`;

export const DECOR_SORTS = Object.freeze({ common: 'Most common', price: 'Cheapest', name: 'By name' });
export const DECOR_LAYOUT_WORDS = Object.freeze({ grid: 'Pictures', list: 'List' });
export const DECOR_GRID_MODES = Object.freeze(['catalogue', 'look', 'own', 'room', 'base']);
export const DECOR_ROOMS_WORD = 'Room';
export const DECOR_FILTERS_WORD = 'Filters';
export const DECOR_ACT_GROUPS = Object.freeze({
  get arrange() { return t('decor.panel.group.arrange', 'Arrange'); }, get use() { return t('decor.panel.group.use', 'Light and storage'); },
  get station() { return t('decor.panel.group.station', 'Crafting station'); },
  get piece() { return t('decor.panel.group.piece', 'This piece'); }, get whole() { return t('decor.panel.group.whole', 'The whole room'); },
  get price() { return t('decor.panel.group.price', 'Price per day'); }, get offer() { return t('decor.panel.group.offer', 'Offer this room'); },
  get rent() { return t('decor.panel.group.rent', 'Rent held'); },
});
export const DECOR_PAINT_WORDS = Object.freeze({
  get climate() { return t('decor.panel.paint.climate', 'Climate'); }, get set() { return t('decor.panel.paint.set', 'Building style'); },
  get style() { return t('decor.panel.paint.style', 'Style'); }, get paint() { return t('decor.panel.paint.paint', 'Paint'); },
});
export function decorFiltersText({ groups, size, storage, light, fav = false }) {
  const n = (groups?.size ?? 0) + (size != null ? 1 : 0) + (storage != null ? 1 : 0) + (light != null ? 1 : 0) + (fav ? 1 : 0);
  return n ? `${DECOR_FILTERS_WORD} (${n})` : DECOR_FILTERS_WORD;
}

export const decorPriceText = (price) => (price == null ? '...' : `${price} gold`);

/**
 * @param {{ price: number|null, ready: boolean, gold: number, count: number, cap: number, yard?: boolean, hall?: boolean, camp?: boolean }} v
 */
export function decorWhyNot({ price, ready, gold, count, cap, yard = false, hall = false, camp = false }) {
  if (price == null) return ready ? t('decor.why.noSize', 'Its size couldn\'t be read, so it can\'t be priced.') : t('decor.why.sizeReading', 'Its size is still being read.');
  if (count >= cap && camp) return t('decor.why.campFull', 'Your camp already holds {cap} pieces.', { cap });
  if (count >= cap) return `${yard ? (hall ? t('decor.why.hallYard', 'The hall\'s yard') : t('decor.why.yourYard', 'Your yard')) : t('decor.why.thisRoom', 'This room')} already holds ${cap} pieces.`;
  if (price > gold) return `You need ${price - gold} more gold.`;
  return null;
}

export const DECOR_HOLDS_LINE = 'It holds things. Empty it first.';
export const decorBaseSub = ({ hidden, dist }) => `${hidden ? t('decor.panel.base.takenOut', 'Taken out') : t('decor.panel.base.inRoom', 'In the room')}${Number.isFinite(dist) ? ` - ${Math.max(0, Math.round(dist))} m away` : ''}`;
export const DECOR_BASE_EMPTY = 'This room has no furniture of its own to take out.';

export const decorRefundText = (paid) => `${decorRefund(paid)} gold`;

export const decorBackTo = (piece) => (piece?.item?.g === DECOR_FURNITURE_GROUP ? t('decor.panel.backTo.things', 'Your things') : t('decor.panel.backTo.pack', 'your pack'));
export function decorPlacedSub({ piece, holds }) {
  const first = piece.item ? `yours, back to ${decorBackTo(piece)} when taken down` : `placed for ${piece.paid} gold`;
  return [first, piece.storage ? (holds ? t('decor.panel.sub.holdsFull', 'holds things (not empty)') : t('decor.panel.sub.holds', 'holds things')) : null, piece.light ? t('decor.panel.sub.light', 'gives light') : null,
    piece.station ? DECOR_STATION_NAMES[piece.station].toLowerCase() : null]
    .filter(Boolean).join(' - ');
}
export function decorStationWords(piece, offered, armed = false) {
  const kind = DECOR_STATIONS.includes(offered) ? offered : DECOR_STATIONS[0];
  const pick = `Station: ${DECOR_STATION_NAMES[kind].replace(/ station$/, '')} >`;
  const gold = `${DECOR_STATION_FEES[kind].toLocaleString('en-US')} gold`;
  if (piece?.station === kind) return armed ? { pick, act: t('decor.panel.station.confirm', 'Press again to destroy it. Nothing is returned'), what: 'station:none' } : { pick, act: t('decor.panel.station.unmake', 'Unmake station (nothing back)'), what: 'arm' };
  if (piece?.station) return { pick, act: `Change station: ${gold} (no refund)`, what: `station:${kind}` };
  return { pick, act: `Make station: ${gold}`, what: `station:${kind}` };
}
export const DECOR_OWN_LINE = 'yours, free to set down, and back to your pack when taken down';
export const DECOR_MOUNT_LINE = 'yours, free to hang on a wall, and back to your pack when taken down';
const ownLine = (e) => (e.furnishing ? decorFurnishLine(e) : e.mount ? DECOR_MOUNT_LINE : DECOR_OWN_LINE);
export function decorFurnishLine(e) {
  const as = e?.looks ? ` as any of the ${e.looks.map((k) => DECOR_KINDS[k].toLowerCase()).join(' or ')} you choose` : '';
  return `delivered, free to set down${as}, and back here when taken down`;
}
export const DECOR_LOOK_BUTTON = 'Choose its look';
export const DECOR_LOOK_LINE = 'Choose how it looks. Any of these costs nothing.';

export const decorDoorLine = (n) => (n == null ? t('decor.panel.door.finding', 'hangs in a doorway. Finding the doorways...') : n === 0 ? t('decor.panel.door.none', 'hangs in a doorway. This house has none free')
  : `hangs in a doorway, ${n} free here, marked while you place it`);
export function decorLookText(part, choice) {
  if (!choice) return t('decor.panel.look.townOwn', 'The town\'s own');
  if (part === 'walls' || part === 'windows') return `${HOME_LOOK_SET_NAMES[choice.set]}, ${HOME_LOOK_CLIMATE_NAMES[choice.climate]}`;
  return `${HOME_LOOK_CLIMATE_NAMES[choice.climate]}, style ${choice.record + 1}`;
}
export const decorLookStart = (part) => (part === 'walls' || part === 'windows' ? { set: 'village', climate: 'temperate' } : { climate: 'temperate', record: 0 });
export const DECOR_LOOK_STYLES = 6;
export const DECOR_RENT_ONE_ROOM = 'A one-room house has no room to rent out. Hang a door in a doorway to split it into two.';
export const DECOR_RENT_FINDING = 'Finding the rooms of your house...';
export const decorRentDueText = (due) => (due > 0 ? `Collect rent: ${due} gold` : t('decor.panel.rent.none', 'No rent to collect'));
/** Each group's chip icon, from the icon set the kinds already draw. */
export const DECOR_GROUP_ICON = Object.freeze({
  seating: 'furniture', tables: 'furniture', beds: 'bed', storage: 'storage', shelves: 'shelf', hearths: 'light', lights: 'light',
  kitchen: 'boxes', wall: 'decor', floor: 'decor', altars: 'treasure', arms: 'arms', treasure: 'treasure', clothing: 'clothing',
  plants: 'nature', outdoor: 'outdoor', dungeon: 'dungeon', doors: 'door', stations: 'furniture', people: 'people', mods: 'mods', misc: 'misc',
});
const metres = (v) => String(Math.round(v * 10) / 10);
/** A catalogue row's second line: its group, its size (in metres when measured), and what it does. */
export function decorRowSub(entry, radius, dims = null) {
  const size = decorSize(radius);
  const sized = dims ? `${dims.map(metres).join(' × ')} m` : size ? DECOR_SIZES[size] : null;
  return [DECOR_GROUPS[entry.group] ?? DECOR_KINDS[entry.kind], sized, entry.storage ? t('decor.panel.sub.holds', 'holds things') : null,
    entry.light ? t('decor.panel.sub.light', 'gives light') : null, entry.station ? t('decor.panel.sub.station', 'crafting station') : null]
    .filter(Boolean).join(' - ');
}

/** The picture each Honor reward wears in the shop, where it has one (public/art/honor). */
export const honorPicture = (offer) => (offer.portrait ? `${offer.portrait}-0` : offer.id === 'wayfarer-lantern' ? 'wayfarer-lantern' : null);
/** What each Honor reward does, in a line. */
export function honorWhat(offer) {
  if (offer.id === 'wayfarer-lantern') return t('decor.honor.what.lantern', 'Place it in your online home or guild hall to mark that place on your travel map. Travel there is free.');
  if (offer.id === 'party-map-table') return t('decor.honor.what.mapTable', 'A table map of the Bay that shows where your friends are.');
  if (offer.aura) return t('decor.honor.what.aura', 'A glow around your character, added to your wardrobe.');
  if (offer.id === 'fox-tea-maid') return t('decor.honor.what.teaMaid', 'A tea maid to stand in your home.');
  if (offer.id === 'lungaris-coffee-maid') return t('decor.honor.what.coffeeMaid', 'A coffee maid to stand in your home.');
  return '';
}

function injectStyle(doc) {
  if (!doc?.getElementById || doc.getElementById(DECOR_STYLE_ID)) return;
  const s = doc.createElement('style');
  s.id = DECOR_STYLE_ID;
  s.textContent = DECOR_CSS;
  (doc.head ?? doc.body)?.append(s);
}
const maker = (doc) => (tag, cls, text) => {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const swallowPresses = (node) => {
  const swallow = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) node.addEventListener(t, swallow);
};

/** @param {{ onPress: () => void, touch?: boolean, doc?: any }} opts */
export function createDecorButton({ onPress, touch = false, doc = document }) {
  injectStyle(doc);
  const el = maker(doc);
  const btn = el('button', `dfdecor-open${touch ? ' touch' : ''}`, t('decor.panel.decorate', 'Decorate'));
  btn.type = 'button';
  btn.dataset.dficon = 'decorate';
  btn.dataset.up = '0';
  swallowPresses(btn);
  btn.addEventListener('click', () => { if (btn.dataset.up === '1') onPress(); });
  doc.body?.append(btn);
  let alive = true;
  return {
    root: btn,
    render(up) { if (!alive) return; const v = up ? '1' : '0'; if (btn.dataset.up !== v) btn.dataset.up = v; },
    isUp: () => btn.dataset.up === '1',
    destroy() { if (!alive) return; alive = false; btn.remove?.(); },
  };
}

/** @param {{ onHonor?: (offer: any) => void, onFlex?: (offer: any) => void, onCalling?: (piece: any) => void, onPlace: (entry: any) => void, onClose?: () => void, onPoint?: (entry: any) => void, thumbOf?: (entry: any) => Promise<string|null>|null, onMove?: (piece: any) => void, onDuplicate?: (piece: any) => void, onRemove?: (piece: any) => void, onToggle?: (piece: any, what: string) => void, onTurn?: (piece: any, dir: number) => void, onRename?: (piece: any) => void, onAccess?: (piece: any) => void, onPlaceLook?: (furniture: any, look: any) => void, onBase?: (keys: string[], out: boolean) => void, onRoom?: (id: number) => void, onRent?: (what: string, row: any, price: number|null) => void, onPaint?: (what: string, look: any) => void, onHot?: (key: string) => void, useLabel?: (piece: any) => string, doc?: any, win?: any, thumbKeyOf?: (entry: any) => string, onDecorators?: () => void }} opts */
export function createDecorPanel({
  onPlace, onClose = () => {}, onPoint = () => {}, thumbOf = () => null, onMove = () => {}, onDuplicate = () => {}, onRemove = () => {}, onToggle = () => {},
  onTurn = () => {}, onRename = () => {}, onAccess = () => {}, useLabel = () => t('decor.panel.useMe', 'Who may use: Me'), onPlaceLook = () => {}, onBase = () => {}, onRoom = () => {}, onRent = () => {}, onPaint = () => {}, onHot = () => {}, doc = document, win = globalThis,
  thumbKeyOf = (e) => e.key, onDecorators = () => {}, onHonor = () => {}, onFlex = () => {}, onCalling = () => {},
}) {
  injectStyle(doc);
  const el = maker(doc);
  const root = el('div', 'dfdecor');
  root.dataset.state = 'closed';
  const kindTip = el('div', 'dfdecor-tip');
  kindTip.hidden = true;
  kindTip.setAttribute('role', 'tooltip');
  root.append(kindTip);
  function hideKindTip() { kindTip.hidden = true; }
  function showKindTip(btn, text) {
    const r = btn.getBoundingClientRect?.();
    if (!r || !r.width) return;
    kindTip.textContent = text;
    kindTip.hidden = false;
    kindTip.style.left = `${r.left + r.width / 2}px`;
    kindTip.style.top = `${r.top}px`;
  }
  const card = el('div', 'dfdecor-card');
  card.dataset.mode = 'catalogue';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', t('decor.panel.decorate', 'Decorate'));
  root.append(card);
  swallowPresses(card);

  const head = el('div', 'dfdecor-head');
  const whereLine = el('div', 'dfdecor-where');
  whereLine.hidden = true;
  const close = el('button', 'dfdecor-btn dfdecor-close', t('decor.panel.close', 'Close'));
  close.type = 'button';
  const layoutChips = el('div', 'dfdecor-chips dfdecor-layout');
  const tabs = el('div', 'dfdecor-tabs ui-tabs');
  // The Decorators open a window of their own: a door beside Close, not one of this window's views
  const doorsBtn = el('button', 'dfdecor-btn dfdecor-doors', '');
  doorsBtn.type = 'button';
  doorsBtn.dataset.dficon = 'list';
  doorsBtn.hidden = true;
  doorsBtn.addEventListener('click', () => onDecorators());
  head.append(whereLine, doorsBtn, close, tabs);
  tabs.setAttribute('role', 'tablist');
  const roomsBar = el('div', 'dfdecor-roomsbar');
  const filters = el('div', 'dfdecor-filters');
  const search = el('input', 'dfdecor-search');
  search.type = 'search';
  search.setAttribute('placeholder', t('decor.panel.search', 'Search by name'));
  search.setAttribute('aria-label', t('decor.panel.search.aria', 'Search the catalog'));
  const kindChips = el('div', 'dfdecor-chips dfdecor-kinds');
  const sizeChips = el('div', 'dfdecor-chips');
  const hasChips = el('div', 'dfdecor-chips dfdecor-has');
  const sortChips = el('div', 'dfdecor-chips');
  const group = (label, chips, cls) => { const g = el('div', `dfdecor-fgroup ${cls}`); g.append(el('span', 'dfdecor-flabel', label), chips); return g; };
  const filterToggle = el('button', 'dfdecor-chip dfdecor-ftoggle', DECOR_FILTERS_WORD);
  filterToggle.type = 'button';
  filterToggle.setAttribute('aria-expanded', 'false');
  filterToggle.addEventListener('click', () => { filters.dataset.open = filters.dataset.open === '1' ? '0' : '1'; filterToggle.setAttribute('aria-expanded', filters.dataset.open === '1' ? 'true' : 'false'); });
  const searchGroup = el('div', 'dfdecor-fgroup dfdecor-fg-search');
  searchGroup.append(search, filterToggle, layoutChips);
  const lineOne = el('div', 'dfdecor-fline');
  lineOne.append(searchGroup);
  // The groups lead: they are what a player looks for ("a fireplace"), so they never fold away.
  const lineTwo = el('div', 'dfdecor-fline');
  lineTwo.append(group(t('decor.panel.filter.group', 'Show'), kindChips, 'dfdecor-fg-kinds'));
  const lineThree = el('div', 'dfdecor-fline dfdecor-fline-more');
  lineThree.append(group(t('decor.panel.filter.sort', 'Sort'), sortChips, 'dfdecor-fg-sort'), group(t('decor.panel.filter.size', 'Size'), sizeChips, 'dfdecor-fg-size'), group(t('decor.panel.filter.has', 'Show only'), hasChips, 'dfdecor-fg-has'));
  filters.append(lineOne, lineTwo, lineThree);

  const body = el('div', 'dfdecor-body');
  const list = el('div', 'dfdecor-list');
  list.setAttribute('role', 'listbox');
  const side = el('div', 'dfdecor-side');
  const preview = el('div', 'dfdecor-preview');
  const previewImg = el('img', '');
  previewImg.setAttribute('alt', '');
  const previewGl = el('canvas', '');
  preview.append(previewImg, previewGl);
  const pickName = el('div', 'dfdecor-pick-name');
  const pickLine = el('div', 'dfdecor-pick-line');
  const pickPrice = el('div', 'dfdecor-pick-price');
  const place = el('button', 'dfdecor-btn dfdecor-place', t('decor.panel.place', 'Place'));
  place.type = 'button';
  const sideFav = el('button', 'dfdecor-btn dfdecor-mark dfdecor-fav', t('decor.panel.favourite', 'Favourite'));
  sideFav.type = 'button';
  const sideHot = el('button', 'dfdecor-btn dfdecor-mark', t('decor.panel.hotbar', 'Hotbar'));
  sideHot.type = 'button';
  const placeRow = el('div', 'dfdecor-place-row');
  placeRow.append(sideFav, sideHot, place);
  const roomActions = el('div', 'dfdecor-room-actions');
  const act = (label, fn) => { const b = el('button', 'dfdecor-btn', label); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const actGroup = (label, btns, cls = '') => {
    const g = el('div', cls ? `dfdecor-acts ${cls}` : 'dfdecor-acts');
    const row = el('div', 'dfdecor-acts-btns');
    row.append(...btns);
    g.append(el('div', 'dfdecor-acts-label', label), row);
    return g;
  };
  const moveBtn = act('Move', () => { const it = placedSelected(); if (it && !moveBtn.disabled) { hide(); onMove(it.piece); } });
  const renameBtn = act('Rename', () => { const it = placedSelected(); if (it && !renameBtn.disabled) onRename(it.piece); });
  const dupBtn = act('Duplicate', () => { const it = placedSelected(); if (it && !dupBtn.disabled) { hide(); onDuplicate(it.piece); } });
  const turnBtn = (label, dir) => { const b = act(label, () => { const it = placedSelected(); if (it && !b.disabled) onTurn(it.piece, dir); }); return b; };
  const turnLeftBtn = turnBtn(t('decor.panel.act.turnLeft', 'Turn left'), -1), turnRightBtn = turnBtn(t('decor.panel.act.turnRight', 'Turn right'), 1);
  const lightBtn = act('Light', () => { const it = placedSelected(); if (it) onToggle(it.piece, 'light'); });
  const storeBtn = act(t('decor.panel.act.holds', 'Holds things'), () => { const it = placedSelected(); if (it && !storeBtn.disabled) onToggle(it.piece, 'storage'); });
  const accessBtn = act(t('decor.panel.useMe', 'Who may use: Me'), () => { const it = placedSelected(); if (it && !accessBtn.disabled) onAccess(it.piece); });
  const removeBtn = act('Remove', () => { const it = placedSelected(); if (it && !removeBtn.disabled) onRemove(it.piece); });
  let stationOffer = DECOR_STATIONS[0], stationFor = null, stationArmed = null;
  const stationPick = act('Station', () => { const o = stationsOffered(view?.trader !== false); stationOffer = o[(o.indexOf(stationOffer) + 1) % o.length]; stationArmed = null; paintRoomSide(); });
  const stationBtn = act(t('decor.panel.act.makeStation', 'Make station'), () => {
    const it = placedSelected();
    if (!it || stationBtn.disabled) return;
    const what = stationBtn.dataset.what;
    if (what === 'arm') { stationArmed = it.piece.id; paintRoomSide(); return; }
    stationArmed = null;
    if (what) onToggle(it.piece, what);
  });
  for (const b of [lightBtn, storeBtn, stationPick, stationBtn]) b.className += ' dfdecor-yardless';
  for (const b of [stationPick, stationBtn]) b.className += ' flat';
  removeBtn.className += ' warn flat';
  roomActions.append(actGroup(DECOR_ACT_GROUPS.arrange, [moveBtn, dupBtn, turnLeftBtn, turnRightBtn, renameBtn]),
    actGroup(DECOR_ACT_GROUPS.use, [lightBtn, storeBtn, accessBtn], 'dfdecor-yardless'),
    actGroup(DECOR_ACT_GROUPS.station, [stationPick, stationBtn], 'dfdecor-yardless'),
    actGroup('', [removeBtn]));
  const baseActions = el('div', 'dfdecor-base-actions');
  const baseBtn = act(t('decor.panel.act.takeOut', 'Take out'), () => { const it = baseSelected(); if (it && !baseBtn.disabled) onBase([it.key], !it.hidden); });
  const allOutBtn = act(t('decor.panel.act.takeAllOut', 'Take all out'), () => { const ks = roomed(view?.base ?? []).filter((it) => !it.hidden && !it.door).map((it) => it.key); if (ks.length) onBase(ks, true); });
  const allBackBtn = act(t('decor.panel.act.putAllBack', 'Put all back'), () => { const ks = roomed(view?.base ?? []).filter((it) => it.hidden && !it.door).map((it) => it.key); if (ks.length) onBase(ks, false); });
  baseActions.append(actGroup(DECOR_ACT_GROUPS.piece, [baseBtn]), actGroup(DECOR_ACT_GROUPS.whole, [allOutBtn, allBackBtn]));
  const rentActions = el('div', 'dfdecor-rent-actions');
  const priceBtns = RENT_PRICE_STEPS.map((step) => act(`${step > 0 ? '+' : ''}${step}`, () => { const it = rentSelected(); if (!it) return; rentPrices.set(rentKeyOf(it), rentPriceStep(rentPriceOf(it), step)); paintRentSide(); }));
  const offerBtn = act(t('decor.panel.act.offerRent', 'Offer to rent'), () => { const it = rentSelected(); if (it && !offerBtn.disabled) onRent('offer', it, rentPriceOf(it)); });
  const withdrawBtn = act(t('decor.panel.act.stopOffering', 'Stop offering'), () => { const it = rentSelected(); if (it && !withdrawBtn.disabled) onRent('withdraw', it, null); });
  const collectBtn = act(t('decor.panel.act.collectRent', 'Collect rent'), () => { if (!collectBtn.disabled) onRent('collect', null, null); });
  rentActions.append(actGroup(DECOR_ACT_GROUPS.price, priceBtns), actGroup(DECOR_ACT_GROUPS.offer, [offerBtn, withdrawBtn]),
    actGroup(DECOR_ACT_GROUPS.rent, [collectBtn]));
  const paintActions = el('div', 'dfdecor-paint-actions');
  const paintClimates = el('div', 'dfdecor-chips');
  const paintKinds = el('div', 'dfdecor-chips');
  const paintBtns = el('div', 'dfdecor-paint-btns');
  const ownBtn = act(t('decor.panel.look.townOwn', 'The town\'s own'), () => { if (!paintPart || !paintLook) return; delete paintLook[paintPart]; tryLook(); });
  const paintBtn = act(t('decor.panel.act.paintIt', 'Paint it'), () => { if (!paintBtn.disabled) onPaint('commit', homeLookOf(paintLook)); });
  const backBtn = act(t('decor.panel.act.putBack', 'Put back'), () => { paintLook = { ...(view?.paint?.current ?? {}) }; tryLook(); });
  paintBtns.append(ownBtn, paintBtn, backBtn);
  const climateLabel = el('div', 'dfdecor-acts-label');
  const paintKindsLabel = el('div', 'dfdecor-acts-label');
  const climateGroup = el('div', 'dfdecor-acts');
  climateGroup.append(climateLabel, paintClimates);
  const paintKindsGroup = el('div', 'dfdecor-acts');
  paintKindsGroup.append(paintKindsLabel, paintKinds);
  paintActions.append(climateGroup, paintKindsGroup, paintBtns);
  const pickWhy = el('div', 'dfdecor-pick-why');
  side.append(preview, pickName, pickLine, pickPrice, pickWhy, placeRow, roomActions, baseActions, rentActions, paintActions);
  for (const b of [offerBtn, withdrawBtn, collectBtn]) b.className += ' flat';
  for (const [b, icon] of [[place, 'place'], [moveBtn, 'move'], [dupBtn, 'place'], [turnLeftBtn, 'turn-left'], [turnRightBtn, 'turn-right'], [lightBtn, 'light'],
    [storeBtn, 'storage'], [accessBtn, 'list'], [stationPick, 'list'], [stationBtn, 'station'], [removeBtn, 'remove'], [baseBtn, 'take-out'], [allOutBtn, 'take-out'],
    [allBackBtn, 'put-back'], [offerBtn, 'rent'], [withdrawBtn, 'remove'], [collectBtn, 'treasure'], [ownBtn, 'back'], [paintBtn, 'paint'], [backBtn, 'back']]) b.dataset.dficon = icon;
  body.append(list, side);

  const foot = el('div', 'dfdecor-foot');
  const footCount = el('span', '');
  const footGold = el('span', '');
  const footStatus = el('span', '');
  foot.append(footCount, footGold, footStatus);

  card.append(head, roomsBar, filters, body, foot);
  doc.body?.append(root);

  let alive = true;
  let open = false;
  let unregister = () => {};
  /** @type {any} */
  let view = null;
  const f = { groups: new Set(), text: '', size: null, storage: null, light: null, fav: false, sort: 'common' };
  let selectedKey = null;
  let hoverKey = null;
  let layout = 'grid';
  let mode = 'catalogue';
  let rentKey = null;
  let paintPart = null;
  /** @type {any} */
  let paintLook = null;
  /** @type {Map<string, number>} */
  const rentPrices = new Map();
  let baseKey = null;
  let placedId = null;
  let ownKey = null;
  let lookFor = null;
  let lookKey = null;
  let listSig = '';
  let pointedKey;
  /** @type {Map<string, string|null>} */
  const thumbs = new Map();
  /** @type {Map<string, any[]>} */
  const waiting = new Map();
  /** @type {Set<string>} */
  const inFlight = new Set();
  function askThumb(e, img = null) {
    const k = thumbKeyOf(e);
    const known = thumbs.get(k);
    if (known) { img?.setAttribute('src', known); return; }
    if (thumbs.has(k) && !inFlight.has(k)) return;
    if (img) waiting.set(k, [...(waiting.get(k) ?? []), img]);
    if (inFlight.has(k)) return;
    thumbs.set(k, null);
    inFlight.add(k);
    const settle = (url) => {
      inFlight.delete(k);
      thumbs.set(k, url ?? null);
      const imgs = waiting.get(k) ?? [];
      waiting.delete(k);
      if (!url || !alive) return;
      for (const i of imgs) i.setAttribute('src', url);
      if ((hoverKey ?? selectedKey) === e.key) paintSide();
    };
    Promise.resolve(thumbOf(e)).then(settle, () => settle(null));
  }
  const Watch = win?.IntersectionObserver;
  const watcher = typeof Watch === 'function'
    ? new Watch((items) => {
      for (const it of items) {
        if (!it.isIntersecting) continue;
        watcher.unobserve(it.target);
        it.target.decorThumb?.();
      }
    }, { root: list })
    : null;

  function modelPicture(thumb, shape, r = null) {
    const img = el('img', 'dfdecor-modelpic');
    img.setAttribute('alt', '');
    thumb.append(img);
    const known = thumbs.get(thumbKeyOf(shape));
    if (known) img.setAttribute('src', known);
    else if (r && watcher) { r.decorThumb = () => askThumb(shape, img); watcher.observe(r); } else askThumb(shape, img);
  }

  const placedSelected = () => (view?.placed ?? []).find((it) => it.piece.id === placedId) ?? null;
  const rentKeyOf = (it) => (it.id != null ? `r${it.id}` : `o${it.offer?.room}`);
  const rentSelected = () => (view?.rent?.rows ?? []).find((it) => rentKeyOf(it) === rentKey) ?? null;
  const rentPriceOf = (it) => rentPrices.get(rentKeyOf(it)) ?? it.offer?.price ?? RENT_PRICE_FIRST;
  const roomsUp = () => Array.isArray(view?.rooms) && view.rooms.length > 1 && view.roomId != null;
  const roomed = (list) => (roomsUp() ? list.filter((it) => it.room == null || it.room === view.roomId) : list);
  const placedShape = (it) => it.entry ?? { key: `placed:${it.piece.id}`, model: it.piece.model, flat: it.piece.flat, item: it.piece.item ?? null, kind: 'decor', name: it.name };
  const ownSelected = () => (view?.own ?? []).find((e) => e.key === ownKey) ?? null;
  const baseSelected = () => (view?.base ?? []).find((it) => it.key === baseKey) ?? null;
  const baseShape = (it) => ({ key: it.shape, model: it.model, flat: it.flat, kind: it.kind, name: it.name });
  const lookOf = () => (view?.own ?? []).find((e) => e.key === lookFor && e.looks) ?? null;
  const lookSelected = () => {
    const furn = lookOf();
    return furn ? (view?.entries ?? []).find((e) => e.key === lookKey && furn.looks.includes(e.kind)) ?? null : null;
  };
  const shown = () => {
    if (mode === 'room') { const it = placedSelected(); return it ? placedShape(it) : null; }
    if (mode === 'base') { const it = baseSelected(); return it ? baseShape(it) : null; }
    if (mode === 'own') return (view?.own ?? []).find((e) => e.key === (hoverKey ?? ownKey)) ?? null;
    return (view?.entries ?? []).find((e) => e.key === (hoverKey ?? (mode === 'look' ? lookKey : selectedKey))) ?? null;
  };
  const selected = () => (mode === 'own' ? ownSelected() : mode === 'look' ? lookSelected()
    : (view?.entries ?? []).find((e) => e.key === selectedKey) ?? null);
  const priceOf = (e) => (e && view?.priceOf ? view.priceOf(e) : null);
  const radiusOf = (e) => (e && view?.radiusOf ? view.radiusOf(e) : null);
  const sizeOf = (e) => (e && view?.sizeOf ? view.sizeOf(e) : null);

  function chip(label, pressed, onClick, icon = null, iconOnly = false) {
    const c = el('button', iconOnly ? 'dfdecor-chip dfdecor-kicon' : 'dfdecor-chip', iconOnly ? '' : label);
    c.type = 'button';
    if (icon) c.dataset.dficon = icon;
    if (iconOnly) {
      c.setAttribute('aria-label', label);
      c.addEventListener('mouseenter', () => showKindTip(c, label));
      c.addEventListener('mouseleave', hideKindTip);
      c.addEventListener('focus', () => showKindTip(c, label));
      c.addEventListener('blur', hideKindTip);
    }
    c.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    if (pressed) c.classList.add('on');
    c.addEventListener('click', onClick);
    return c;
  }
  /** A view of the panel: the kit's tab, with its count apart from its name. */
  function tab(label, chosen, onClick, icon = null, count = null) {
    const c = el('button', 'dfdecor-tab ui-tab', label);
    c.type = 'button';
    c.setAttribute('role', 'tab');
    c.setAttribute('aria-selected', chosen ? 'true' : 'false');
    if (chosen) c.classList.add('on');
    if (icon) c.dataset.dficon = icon;
    if (count != null) c.append(el('span', 'ui-count', String(count)));
    c.addEventListener('click', onClick);
    return c;
  }
  function badges({ storage = false, light = false, station = false }) {
    const b = el('span', 'dfdecor-badges');
    const one = (icon, word) => { const x = el('span', 'dfdecor-badge'); x.dataset.dficon = icon; x.title = word; x.setAttribute('aria-label', word); return x; };
    if (storage) b.append(one('storage', t('decor.panel.badge.storage', 'Holds things')));
    if (light) b.append(one('light', t('decor.panel.badge.light', 'Gives light')));
    if (station) b.append(one('station', t('decor.panel.badge.station', 'Crafting station')));
    return b;
  }
  function drawTabs() {
    doorsBtn.hidden = !view?.decorators;
    if (view?.decorators && doorsBtn.textContent !== view.decorators) doorsBtn.textContent = view.decorators;
    if (card.dataset.yard !== (view?.yard ? '1' : '0')) card.dataset.yard = view?.yard ? '1' : '0';
    if (view?.yard) {
      tabs.replaceChildren(tab(t('decor.panel.tab.catalog', 'Catalog'), mode === 'catalogue', () => setMode('catalogue'), 'all'),
        tab(t('decor.panel.tab.yard', 'In this yard'), mode === 'room', () => setMode('room'), 'nature', (view.placed ?? []).length),
        ...(view.paint ? [tab(t('decor.panel.tab.exterior', 'Exterior'), mode === 'paint', () => setMode('paint'), 'paint')] : []),
      );
      roomsBar.replaceChildren();
      return;
    }
    const n = roomed(view?.placed ?? []).length;
    const m = view?.own?.length ?? 0;
    const k = roomed(view?.base ?? []).length;
    tabs.replaceChildren(tab(t('decor.panel.tab.catalog', 'Catalog'), mode === 'catalogue', () => setMode('catalogue'), 'all'),
      tab(t('decor.panel.tab.room', 'In this room'), mode === 'room', () => setMode('room'), 'room', n),
      ...(view?.template ? [] : [tab(t('decor.panel.tab.own', 'Your things'), mode === 'own' || mode === 'look', () => setMode('own'), 'own', m),
        tab(t('decor.panel.tab.base', 'Built in'), mode === 'base', () => setMode('base'), 'furniture', k)]),
      ...(view?.honor ? [tab(t('decor.honor.shop', 'Honor Shop'), mode === 'honor', () => setMode('honor'), 'treasure', view.honor.balance)] : []),
      ...(view?.calling ? [tab(t('decor.calling.tab', 'Calling'), mode === 'calling', () => setMode('calling'), 'treasure')] : []),
      ...(view?.flex ? [tab(t('decor.flex.tab', 'League pieces'), mode === 'flex', () => setMode('flex'), 'treasure')] : []),
      ...(view?.rent ? [tab(t('decor.panel.tab.rent', 'Rooms to rent'), mode === 'rent', () => setMode('rent'), 'rent', (view.rent.rows ?? []).filter((r) => r.offer).length)] : []),
      ...(view?.paint?.caravan ? [tab(t('decor.panel.tab.paint', 'Paint'), mode === 'paint', () => setMode('paint'), 'paint')] : []),
    );
    roomsBar.replaceChildren(...roomChips());
  }
  function roomChips() {
    if (!roomsUp()) return [];
    const placed = view.placed ?? [];
    return [el('span', 'dfdecor-flabel dfdecor-rooms-label', DECOR_ROOMS_WORD), ...view.rooms.map((r) => {
      const c = el('button', 'dfdecor-chip dfdecor-room', `${r.name} (${placed.filter((it) => it.room === r.id).length})`);
      c.type = 'button';
      c.dataset.room = String(r.id);
      c.setAttribute('aria-pressed', r.id === view.roomId ? 'true' : 'false');
      c.addEventListener('click', () => { if (r.id !== view.roomId) onRoom(r.id); });
      return c;
    })];
  }
  function setMode(m) {
    if (mode === m) return;
    if (mode === 'paint') { paintLook = null; onPaint('reset', null); }
    mode = m;
    card.dataset.mode = m;
    hoverKey = null;
    redraw();
  }
  function chooseLook(key, look = null) {
    lookFor = key;
    lookKey = look;
    if (mode === 'look') redraw(); else setMode('look');
  }
  function placedRow(it) {
    const r = el('div', 'dfdecor-row');
    r.setAttribute('role', 'option');
    r.dataset.key = it.piece.id;
    r.setAttribute('aria-selected', it.piece.id === placedId ? 'true' : 'false');
    const thumb = el('span', 'dfdecor-thumb');
    const shape = placedShape(it);
    if (shape.flat && it.entry) {
      const img = el('img', '');
      img.setAttribute('alt', '');
      thumb.append(img);
      const known = thumbs.get(thumbKeyOf(shape));
      if (known) img.setAttribute('src', known); else askThumb(shape, img);
    } else {
      thumb.textContent = (DECOR_KINDS[shape.kind] ?? 'Decorations').slice(0, 2);
      thumb.dataset.dficon = DECOR_KINDS[shape.kind] ? shape.kind : 'decor';
      if (shape.model != null) modelPicture(thumb, shape);
    }
    const main = el('span', 'dfdecor-row-main');
    main.append(el('div', 'dfdecor-row-name', it.name), el('div', 'dfdecor-row-sub', decorPlacedSub(it)),
      badges({ storage: !!it.piece.storage, light: !!it.piece.light, station: !!it.piece.station }));
    r.append(thumb, main, el('span', 'dfdecor-row-price', it.piece.item ? 'yours' : `${decorRefundText(it.piece.paid)} back${view?.hall ? ' to the guild' : ''}`));
    r.addEventListener('click', () => { placedId = it.piece.id; redraw(); });
    return r;
  }
  function baseRow(it) {
    const r = el('div', it.hidden ? 'dfdecor-row dim' : 'dfdecor-row');
    r.setAttribute('role', 'option');
    r.dataset.key = it.key;
    r.setAttribute('aria-selected', it.key === baseKey ? 'true' : 'false');
    const thumb = el('span', 'dfdecor-thumb');
    if (it.flat) {
      const img = el('img', '');
      img.setAttribute('alt', '');
      thumb.append(img);
      const shape = baseShape(it);
      const known = thumbs.get(thumbKeyOf(shape));
      if (known) img.setAttribute('src', known); else askThumb(shape, img);
    } else {
      thumb.textContent = (DECOR_KINDS[it.kind] ?? DECOR_KINDS.furniture).slice(0, 2);
      thumb.dataset.dficon = DECOR_KINDS[it.kind] ? it.kind : 'furniture';
      if (it.model != null) modelPicture(thumb, baseShape(it));
    }
    const main = el('span', 'dfdecor-row-main');
    main.append(el('div', 'dfdecor-row-name', it.name), el('div', 'dfdecor-row-sub', decorBaseSub(it)));
    r.append(thumb, main, el('span', 'dfdecor-row-price', it.hidden ? 'out' : 'free'));
    r.addEventListener('click', () => { baseKey = it.key; redraw(); });
    return r;
  }
  function paintRow(part) {
    const r = el('div', 'dfdecor-row');
    r.setAttribute('role', 'option');
    r.dataset.key = part;
    r.setAttribute('aria-selected', part === paintPart ? 'true' : 'false');
    const main = el('span', 'dfdecor-row-main');
    const was = homeLookSig(view?.paint?.current?.[part] ? { [part]: view.paint.current[part] } : null) !== homeLookSig(paintLook?.[part] ? { [part]: paintLook[part] } : null);
    main.append(el('div', 'dfdecor-row-name', HOME_LOOK_PART_NAMES[part]), el('div', 'dfdecor-row-sub', decorLookText(part, paintLook?.[part] ?? null)));
    r.append(el('span', 'dfdecor-thumb', HOME_LOOK_PART_NAMES[part].slice(0, 2)), main, el('span', 'dfdecor-row-price', was ? 'changed' : ''));
    r.addEventListener('click', () => { paintPart = part; redraw(); });
    return r;
  }
  function tryLook() {
    onPaint('preview', homeLookOf(paintLook));
    redraw();
  }
  function lookRecordsOf(part, climate) { return view?.paint?.records?.(part, climate) ?? null; }
  function caravanPaintRow(row) {
    const r = el('div', 'dfdecor-row');
    r.setAttribute('role', 'option');
    r.dataset.key = row.part;
    r.setAttribute('aria-selected', row.part === paintPart ? 'true' : 'false');
    const main = el('span', 'dfdecor-row-main');
    main.append(el('div', 'dfdecor-row-name', row.name), el('div', 'dfdecor-row-sub', row.choices[row.current] ?? ''));
    r.append(el('span', 'dfdecor-thumb', row.name.slice(0, 2)), main, el('span', 'dfdecor-row-price', t('decor.panel.priceFree', 'Free')));
    r.addEventListener('click', () => { paintPart = row.part; redraw(); });
    return r;
  }
  function paintCaravanSide() {
    const row = view.paint.caravan.find((x) => x.part === paintPart) ?? null;
    pickName.textContent = row ? row.name : t('decor.panel.paint.pickCaravan', 'Choose a part of your caravan');
    pickLine.textContent = row ? row.choices[row.current] ?? '' : t('decor.panel.paint.caravanLine', 'Walls, floor and ceiling can each be painted.');
    pickPrice.textContent = t('decor.panel.priceFree', 'Free');
    paintClimates.replaceChildren();
    climateLabel.textContent = '';
    paintKindsLabel.textContent = row ? DECOR_PAINT_WORDS.paint : '';
    paintKinds.replaceChildren(...(row ? row.choices.map((name, i) => chip(name, i === row.current, () => onPaint('caravan', { part: row.part, i }))) : []));
    paintBtns.hidden = true;
    previewImg.removeAttribute?.('src');
    pickWhy.textContent = '';
  }
  function paintPaintSide() {
    if (view?.paint?.caravan) { paintCaravanSide(); return; }
    paintBtns.hidden = false;
    const part = paintPart;
    const choice = part ? paintLook?.[part] ?? null : null;
    pickName.textContent = part ? HOME_LOOK_PART_NAMES[part] : t('decor.panel.paint.pickHouse', 'Choose a part of your house');
    pickLine.textContent = part ? decorLookText(part, choice) : t('decor.panel.paint.houseLine', 'Walls, windows, roof and door can each use a different look from the original game.');
    pickPrice.textContent = t('decor.panel.priceFree', 'Free');
    const set = (next) => { paintLook = { ...paintLook, [part]: next }; tryLook(); };
    const start = () => choice ?? decorLookStart(part);
    paintClimates.replaceChildren(...(part ? Object.keys(HOME_LOOK_CLIMATES).map((c) => chip(HOME_LOOK_CLIMATE_NAMES[c], choice?.climate === c, () => set({ ...start(), climate: c }))) : []));
    climateLabel.textContent = part ? DECOR_PAINT_WORDS.climate : '';
    paintKindsLabel.textContent = !part ? '' : part === 'walls' || part === 'windows' ? DECOR_PAINT_WORDS.set : DECOR_PAINT_WORDS.style;
    if (part === 'walls' || part === 'windows') {
      paintKinds.replaceChildren(...Object.keys(HOME_LOOK_SETS).map((k) => chip(HOME_LOOK_SET_NAMES[k], choice?.set === k, () => set({ ...start(), set: k }))));
    } else if (part) {
      const have = lookRecordsOf(part, (choice ?? decorLookStart(part)).climate);
      const styles = [];
      for (let r = 0; styles.length < DECOR_LOOK_STYLES && r <= 15 && (have == null || r < have); r++) if (!(part === 'door' && r === HOME_LOOK_DOOR_KEPT)) styles.push(r);
      paintKinds.replaceChildren(...styles.map((r) => chip(`Style ${r + 1}`, choice?.record === r, () => set({ ...start(), record: r }))));
    } else {
      paintKinds.replaceChildren();
    }
    ownBtn.disabled = !part || !choice;
    const differs = homeLookSig(homeLookOf(paintLook)) !== homeLookSig(view?.paint?.current ?? null);
    paintBtn.disabled = !differs;
    backBtn.disabled = !differs;
    const sw = part ? homeLookSwatch(part, choice, view?.paint?.season ?? 0) : null;
    const shape = sw ? { key: `look:${sw.archive}.${sw.record}`, flat: [sw.archive, sw.record] } : null;
    if (shape && !thumbs.has(thumbKeyOf(shape))) askThumb(shape);
    const url = shape ? thumbs.get(thumbKeyOf(shape)) : null;
    if (url) previewImg.setAttribute('src', url); else previewImg.removeAttribute?.('src');
    if (preview.dataset.model !== '0') preview.dataset.model = '0';
    pickWhy.textContent = differs ? t('decor.panel.paint.shown', 'This is a preview on your house. Paint it to keep the look and show it to everyone.') : '';
  }
  function rentRow(it) {
    const r = el('div', 'dfdecor-row');
    r.setAttribute('role', 'option');
    r.dataset.key = rentKeyOf(it);
    r.setAttribute('aria-selected', rentKeyOf(it) === rentKey ? 'true' : 'false');
    const main = el('span', 'dfdecor-row-main');
    main.append(el('div', 'dfdecor-row-name', it.name), el('div', 'dfdecor-row-sub', rentRowSub(it, view?.rent?.now ?? 0)));
    r.append(el('span', 'dfdecor-thumb', String(it.id ?? it.offer?.room ?? '')), main, el('span', 'dfdecor-row-price', it.offer ? `${it.offer.price} a day` : '-'));
    r.addEventListener('click', () => { rentKey = rentKeyOf(it); redraw(); });
    return r;
  }
  function honorPage(honor) {
    const page = el('div', 'dfdecor-honor');
    const head = el('div', 'dfdecor-honor-head');
    head.append(el('div', 'dfdecor-honor-points', String(honor.balance)), el('div', 'dfdecor-honor-label', t('decor.honor.toSpend', 'Honor to spend')),
      el('div', 'dfdecor-honor-how', t('decor.honor.how', 'Earn Honor by adventuring with your party: one point for every {minutes} minutes spent together. What you unlock is yours on every character.',
        { minutes: Math.round(HONOR_POINT_MS / 60_000) })));
    const cards = el('div', 'dfdecor-honor-cards');
    for (const offer of honor.rewards) {
      const card = el('div', 'dfdecor-honor-card');
      card.dataset.owned = offer.owned ? '1' : '0';
      card.setAttribute('role', 'group');
      card.setAttribute('aria-label', offer.name);
      const art = el('div', 'dfdecor-honor-art');
      const picture = honorPicture(offer);
      if (picture) { const image = el('img', ''); image.alt = ''; image.src = honorArtUrl(picture); art.append(image); }
      else art.dataset.dficon = offer.aura ? 'fire' : offer.model != null ? 'chart' : 'treasure';
      const buy = el('div', 'dfdecor-honor-buy');
      const short = Math.max(0, offer.cost - honor.balance);
      buy.append(el('div', 'dfdecor-honor-state', offer.owned ? t('decor.honor.owned', 'Unlocked')
        : short ? t('decor.honor.short', '{cost} Honor - {short} more needed', { cost: offer.cost, short }) : t('decor.honor.cost', '{cost} Honor', { cost: offer.cost })));
      const label = offer.owned ? (offer.aura ? t('decor.honor.equip', 'Equip') : t('decor.panel.place', 'Place')) : t('decor.honor.unlock', 'Unlock for {cost} Honor', { cost: offer.cost });
      const button = act(label, () => { if (offer.owned && !offer.aura) hide(); onHonor(offer); });
      button.disabled = !offer.owned && short > 0;
      buy.append(button);
      card.append(art, el('div', 'dfdecor-honor-name', offer.name), el('div', 'dfdecor-honor-what', honorWhat(offer)), buy);
      cards.append(card);
    }
    page.append(head, cards);
    return page;
  }
  function callingPage(calling) {
    const page = el('div', 'dfdecor-honor');
    const head = el('div', 'dfdecor-honor-head');
    head.append(el('div', 'dfdecor-honor-label', calling.name),
      el('div', 'dfdecor-honor-how', t('decor.calling.how', 'Your Company\'s calling has its own room. Place its door against a wall of the hall. It\'s free, and each hall holds one.')));
    const cards = el('div', 'dfdecor-honor-cards');
    for (const piece of calling.pieces) {
      const card = el('div', 'dfdecor-honor-card');
      card.dataset.owned = piece.placed ? '1' : '0';
      card.setAttribute('role', 'group');
      card.setAttribute('aria-label', piece.name);
      const art = el('div', 'dfdecor-honor-art');
      if (piece.picture) { const image = el('img', ''); image.alt = ''; image.src = piece.picture; art.append(image); }
      else art.dataset.dficon = 'door';
      const buy = el('div', 'dfdecor-honor-buy');
      buy.append(el('div', 'dfdecor-honor-state', piece.placed ? t('decor.calling.placed', 'In the hall') : t('decor.flex.free', 'free')));
      const button = act(t('decor.panel.place', 'Place'), () => { hide(); onCalling(piece); });
      button.disabled = !!piece.placed;
      buy.append(button);
      card.append(art, el('div', 'dfdecor-honor-name', piece.name), el('div', 'dfdecor-honor-what', piece.what), buy);
      cards.append(card);
    }
    page.append(head, cards);
    return page;
  }
  function drawChips() {
    const counts = new Map();
    for (const e of view?.entries ?? []) counts.set(e.group, (counts.get(e.group) ?? 0) + 1);
    kindChips.replaceChildren(chip(t('decor.panel.filter.all', 'All'), f.groups.size === 0, () => { f.groups.clear(); redraw(); }, 'all'),
      ...Object.keys(DECOR_GROUPS).filter((g) => counts.has(g)).map((g) => chip(`${DECOR_GROUPS[g]} ${counts.get(g)}`, f.groups.has(g), () => {
        if (f.groups.has(g)) f.groups.delete(g); else f.groups.add(g);
        redraw();
      }, DECOR_GROUP_ICON[g] ?? 'misc')));
    sizeChips.replaceChildren(chip(t('decor.panel.filter.anySize', 'Any size'), f.size === null, () => { f.size = null; redraw(); }),
      ...Object.keys(DECOR_SIZES).map((k) => chip(DECOR_SIZES[k], f.size === k, () => { f.size = f.size === k ? null : k; redraw(); }, `size-${k[0]}`)));
    hasChips.replaceChildren(
      chip(t('decor.panel.filter.holds', 'Holds things'), f.storage === true, () => { f.storage = f.storage ? null : true; redraw(); }, 'storage'),
      chip(t('decor.panel.filter.light', 'Gives light'), f.light === true, () => { f.light = f.light ? null : true; redraw(); }, 'light'),
      chip('Favourites', f.fav, () => { f.fav = !f.fav; redraw(); }));
    sortChips.replaceChildren(...Object.keys(DECOR_SORTS).map((k) => chip(DECOR_SORTS[k], f.sort === k, () => { f.sort = k; redraw(); })));
    const words = decorFiltersText(f);
    if (filterToggle.textContent !== words) filterToggle.textContent = words;
  }

  function row(e, look = false) {
    const r = el('div', 'dfdecor-row');
    r.setAttribute('role', 'option');
    r.dataset.key = e.key;
    r.setAttribute('aria-selected', e.key === (look ? lookKey : selectedKey) ? 'true' : 'false');
    const price = look ? 0 : priceOf(e);
    if (price != null && view && !view.template && price > view.gold) r.className = 'dfdecor-row dim';
    const thumb = el('span', 'dfdecor-thumb');
    if (e.flat) {
      const img = el('img', '');
      img.setAttribute('alt', '');
      thumb.append(img);
      const known = thumbs.get(thumbKeyOf(e));
      if (known) img.setAttribute('src', known);
      else if (watcher) { r.decorThumb = () => askThumb(e, img); watcher.observe(r); } else askThumb(e, img);
    } else {
      thumb.textContent = DECOR_KINDS[e.kind].slice(0, 2);
      thumb.dataset.dficon = e.kind;
      if (e.model != null) modelPicture(thumb, e, r);
    }
    const main = el('span', 'dfdecor-row-main');
    main.append(el('div', 'dfdecor-row-name', e.name), el('div', 'dfdecor-row-sub', decorRowSub(e, radiusOf(e), sizeOf(e))),
      badges({ storage: !!e.storage, light: e.light != null }));
    const priceEl = el('span', 'dfdecor-row-price', price === 0 ? 'free' : decorPriceText(price));
    if (look) r.append(thumb, main, priceEl);
    else {
      const on = loadDecorFavourites().has(e.key);
      const fav = el('button', 'dfdecor-btn dfdecor-mark dfdecor-fav', on ? '★' : '☆');
      fav.type = 'button';
      fav.title = on ? t('decor.panel.unfav', 'Remove favourite') : t('decor.panel.favourite', 'Favourite');
      fav.setAttribute('aria-pressed', on ? 'true' : 'false');
      fav.setAttribute('aria-label', fav.title);
      fav.addEventListener('click', (ev) => { ev.stopPropagation?.(); toggleDecorFavourite(e.key); redraw(); });
      const hotOn = (view?.hot ?? []).includes(e.key);
      const hot = el('button', 'dfdecor-btn dfdecor-mark', t('decor.panel.hotbar', 'Hotbar'));
      hot.type = 'button';
      hot.title = hotOn ? t('decor.panel.unhot', 'Remove from hotbar') : t('decor.panel.hot', 'Add to hotbar');
      hot.setAttribute('aria-pressed', hotOn ? 'true' : 'false');
      hot.setAttribute('aria-label', hot.title);
      hot.addEventListener('click', (ev) => { ev.stopPropagation?.(); onHot(e.key); redraw(); });
      const marks = el('span', 'dfdecor-marks');
      marks.append(fav, hot);
      const end = el('span', 'dfdecor-row-end');
      end.append(priceEl, marks);
      r.append(thumb, main, end);
    }
    r.addEventListener('click', () => { if (look) lookKey = e.key; else selectedKey = e.key; redraw(); });
    r.addEventListener('mouseenter', () => { hoverKey = e.key; paintSide(); });
    r.addEventListener('mouseleave', (ev) => leaveHover(e.key, ev));
    return r;
  }

  function ownRow(e) {
    const r = el('div', 'dfdecor-row');
    r.setAttribute('role', 'option');
    r.dataset.key = e.key;
    r.setAttribute('aria-selected', e.key === ownKey ? 'true' : 'false');
    const thumb = el('span', 'dfdecor-thumb');
    if (e.icon || e.flat) {
      const img = el('img', '');
      img.setAttribute('alt', '');
      thumb.append(img);
      const known = thumbs.get(thumbKeyOf(e));
      if (known) img.setAttribute('src', known); else askThumb(e, img);
    } else {
      thumb.textContent = (DECOR_KINDS[e.looks?.[0]] ?? DECOR_KINDS.furniture).slice(0, 2);
      thumb.dataset.dficon = DECOR_KINDS[e.looks?.[0]] ? e.looks[0] : 'furniture';
    }
    const main = el('span', 'dfdecor-row-main');
    const count = (e.count ?? 1) > 1 ? ` (${e.count})` : '';
    main.append(el('div', 'dfdecor-row-name', `${e.name}${count}`), el('div', 'dfdecor-row-sub', ownLine(e)));
    r.append(thumb, main, el('span', 'dfdecor-row-price', 'free'));
    r.addEventListener('click', () => { ownKey = e.key; redraw(); });
    r.addEventListener('mouseenter', () => { hoverKey = e.key; paintSide(); });
    r.addEventListener('mouseleave', (ev) => leaveHover(e.key, ev));
    return r;
  }

  function redraw() {
    hideKindTip();
    if (!view) return;
    if (mode === 'honor' && !view.honor) { mode = 'catalogue'; card.dataset.mode = mode; }
    if (mode === 'flex' && !view.flex) { mode = 'catalogue'; card.dataset.mode = mode; }
    if (mode === 'calling' && !view.calling) { mode = 'catalogue'; card.dataset.mode = mode; }
    drawTabs();
    // MERCHANT'S COUNTER B: the account's League pieces (and a shop sign where the house has one), each placed free.
    if (mode === 'flex') {
      layoutChips.replaceChildren();
      filters.hidden = true;
      side.hidden = true;
      card.dataset.view = 'list';
      list.replaceChildren(el('div', 'dfdecor-empty', t('decor.flex.note', "Bought from the Merchants' League clerk: free to place in any of your homes.")), ...view.flex.pieces.map((offer) => {
        const row = el('div', 'dfdecor-row');
        const thumb = el('span', 'dfdecor-thumb');
        thumb.dataset.dficon = 'decor';
        modelPicture(thumb, offer, row);
        const end = el('span', 'dfdecor-row-end');
        end.append(el('span', 'dfdecor-row-price', t('decor.flex.free', 'free')), act(t('decor.panel.place', 'Place'), () => { hide(); onFlex(offer); }));
        row.append(thumb, el('span', 'dfdecor-row-name', offer.name), end);
        return row;
      }));
      listSig = signature();
      return;
    }
    // BUNNYFALL: a Company calling's own pieces (net/callingLaw.js), in its hall, free and one of each.
    if (mode === 'calling') {
      layoutChips.replaceChildren();
      filters.hidden = true;
      side.hidden = true;
      card.dataset.view = 'list';
      list.setAttribute('role', 'region');
      list.setAttribute('aria-label', t('decor.calling.tab', 'Calling'));
      list.replaceChildren(callingPage(view.calling));
      listSig = signature();
      return;
    }
    if (mode === 'honor') {
      layoutChips.replaceChildren();
      filters.hidden = true;
      side.hidden = true;
      card.dataset.view = 'list';
      list.setAttribute('role', 'region');
      list.setAttribute('aria-label', t('decor.honor.shop', 'Honor Shop'));
      list.replaceChildren(honorPage(view.honor));
      listSig = signature();
      return;
    }
    filters.hidden = false;
    side.hidden = false;
    list.setAttribute('role', 'listbox');
    list.removeAttribute('aria-label');
    layoutChips.replaceChildren(chip(DECOR_LAYOUT_WORDS.grid, layout === 'grid', () => { layout = 'grid'; redraw(); }, 'all'),
      chip(DECOR_LAYOUT_WORDS.list, layout === 'list', () => { layout = 'list'; redraw(); }, 'list'));
    const shape = layout === 'grid' && DECOR_GRID_MODES.includes(mode) ? 'grid' : 'list';
    if (card.dataset.view !== shape) card.dataset.view = shape;
    drawChips();
    const entries = view.entries;
    watcher?.disconnect();
    waiting.clear();
    if (mode === 'rent' && !view.rent) { mode = 'catalogue'; card.dataset.mode = mode; }
    if (mode === 'paint' && !view.paint) { mode = 'catalogue'; card.dataset.mode = mode; }
    if (mode === 'paint' && view.paint.caravan) {
      if (!view.paint.caravan.some((r) => r.part === paintPart)) paintPart = view.paint.caravan[0]?.part ?? null;
      list.replaceChildren(...view.paint.caravan.map(caravanPaintRow));
      listSig = signature();
      paintSide();
      return;
    }
    if (mode === 'paint') {
      paintLook ??= { ...(view.paint.current ?? {}) };
      list.replaceChildren(...HOME_LOOK_PARTS.map(paintRow));
      listSig = signature();
      paintSide();
      return;
    }
    if (mode === 'rent') {
      const rows = view.rent.rows ?? [];
      if (rentKey && !rows.some((it) => rentKeyOf(it) === rentKey)) rentKey = null;
      list.replaceChildren(...(rows.length ? rows.map(rentRow) : [el('div', 'dfdecor-empty', view.rent.finding ? DECOR_RENT_FINDING : DECOR_RENT_ONE_ROOM)]));
    } else if (mode === 'room') {
      const placed = roomed(view.placed ?? []);
      if (placedId && !placed.some((it) => it.piece.id === placedId)) placedId = null;
      list.replaceChildren(...(placed.length ? placed.map(placedRow) : [el('div', 'dfdecor-empty', t('decor.panel.empty.room', 'Nothing placed in this room yet.'))]));
    } else if (mode === 'base') {
      const rows = roomed(view.base ?? []);
      if (baseKey && !rows.some((it) => it.key === baseKey)) baseKey = null;
      list.replaceChildren(...(rows.length ? rows.map(baseRow) : [el('div', 'dfdecor-empty', DECOR_BASE_EMPTY)]));
    } else if (mode === 'own') {
      const own = view.own ?? [];
      if (ownKey && !own.some((e) => e.key === ownKey)) ownKey = null;
      list.replaceChildren(...(own.length ? own.map(ownRow) : [el('div', 'dfdecor-empty', t('decor.panel.empty.pack', 'Nothing in your pack can stand in a room.'))]));
    } else if (mode === 'look' && !lookOf()) {
      mode = 'own';
      card.dataset.mode = 'own';
      redraw();
      return;
    } else if (!entries) {
      list.replaceChildren(el('div', 'dfdecor-empty', 'Reading the catalog...'));
    } else {
      const look = mode === 'look';
      const shownEntries = look
        ? filterDecor(entries, { kinds: lookOf().looks, text: f.text, size: f.size, sort: f.sort, radiusOf })
        : filterDecor(entries, { groups: f.groups, text: f.text, size: f.size, storage: f.storage, light: f.light, favourite: f.fav ? loadDecorFavourites() : null, sort: f.sort, radiusOf });
      list.replaceChildren(...(shownEntries.length ? shownEntries.map((e) => row(e, look)) : [el('div', 'dfdecor-empty', t('decor.panel.empty.none', 'Nothing matches.'))]));
    }
    listSig = signature();
    paintSide();
  }
  const signature = () => [view?.honor?.version ?? '', (view?.flex?.pieces ?? []).map((f) => f.key).join(','), view?.entries ? view.entries.length : -1, view?.ready ? 1 : 0, view?.sized ?? 0, view?.gold ?? 0, view?.count ?? 0,
    (view?.placed ?? []).map((it) => `${it.piece.id}:${it.piece.paid}:${it.piece.light ? 1 : 0}:${it.piece.storage ? 1 : 0}:${it.holds ? 1 : 0}:${it.piece.station ?? ''}:${it.piece.item ? 1 : 0}:${it.piece.name ?? ''}:${it.room ?? ''}`).join(','),
    (view?.own ?? []).map((e) => `${e.key}:${e.name}:${e.count ?? 1}`).join(','),
    (view?.base ?? []).map((it) => `${it.key}:${it.name}:${it.hidden ? 1 : 0}:${it.holds ? 1 : 0}:${it.room ?? ''}`).join(','),
    (view?.rooms ?? []).map((r) => `${r.id}:${r.name}`).join(','), view?.roomId ?? '', view?.doorways ?? '',
    view?.yard ? 'y' : '', view?.paint ? homeLookSig(view.paint.current) : '-',
    (view?.paint?.caravan ?? []).map((r) => `${r.part}:${r.current}`).join(','),
    paintPart === 'roof' || paintPart === 'door' ? String(lookRecordsOf(paintPart, (paintLook?.[paintPart] ?? decorLookStart(paintPart)).climate)) : '',
    view?.rent ? `${view.rent.due}:${view.rent.busy ? 1 : 0}${view.rent.loaded ? 1 : 0}${view.rent.finding ? 1 : 0}:${(view.rent.rows ?? []).map((r) => `${rentKeyOf(r)}:${r.offer ? `${r.offer.price}.${r.offer.taken ? 1 : 0}.${r.offer.listed ? 1 : 0}.${r.offer.until ?? ''}` : '-'}`).join(',')}` : ''].join('|');

  function leaveHover(key, ev) {
    if (hoverKey !== key) return;
    const to = ev?.relatedTarget;
    if (to && (to === list || list.contains?.(to))) return;
    hoverKey = null;
    paintSide();
  }

  function paintMarks() {
    const e = shown();
    const markable = !!e?.key && e.kind !== 'own';
    const favOn = markable && loadDecorFavourites().has(e.key);
    const hotOn = markable && (view?.hot ?? []).includes(e.key);
    sideFav.disabled = !markable;
    sideHot.disabled = !markable;
    sideFav.title = favOn ? t('decor.panel.unfav', 'Remove favourite') : t('decor.panel.favourite', 'Favourite');
    sideHot.title = hotOn ? t('decor.panel.unhot', 'Remove from hotbar') : t('decor.panel.hot', 'Add to hotbar');
    sideFav.setAttribute('aria-pressed', favOn ? 'true' : 'false');
    sideHot.setAttribute('aria-pressed', hotOn ? 'true' : 'false');
    sideFav.setAttribute('aria-label', sideFav.title);
    sideHot.setAttribute('aria-label', sideHot.title);
  }

  function paintSide() {
    if (mode === 'honor' || mode === 'flex') return;
    const e = shown();
    const sel = selected();
    if (!e) {
      pickName.textContent = mode === 'own' ? ((view?.own?.length ?? 0) ? t('decor.panel.pick.own', 'Choose one of your things') : '') : view?.entries ? t('decor.panel.pick.piece', 'Choose a piece') : '';
      pickLine.textContent = '';
      pickPrice.textContent = '';
      previewImg.removeAttribute?.('src');
    } else if (e.kind === 'own') {
      pickName.textContent = e.name;
      pickLine.textContent = ownLine(e);
      pickPrice.textContent = t('decor.panel.priceFree', 'Free');
      if (!thumbs.has(thumbKeyOf(e))) askThumb(e);
      const url = thumbs.get(thumbKeyOf(e));
      if (url) previewImg.setAttribute('src', url); else previewImg.removeAttribute?.('src');
    } else {
      pickName.textContent = e.name;
      pickLine.textContent = e.kind === 'door' && mode === 'catalogue' ? `${decorRowSub(e, radiusOf(e), sizeOf(e))} - ${decorDoorLine(view?.doorways ?? null)}` : decorRowSub(e, radiusOf(e), sizeOf(e));
      pickPrice.textContent = priceOf(e) === 0 ? t('decor.panel.free', 'Free') : decorPriceText(priceOf(e));
      if (e.flat && !thumbs.has(thumbKeyOf(e))) askThumb(e);
      const url = e.flat ? thumbs.get(thumbKeyOf(e)) : null;
      if (url) previewImg.setAttribute('src', url); else previewImg.removeAttribute?.('src');
    }
    if (mode === 'look') {
      pickName.textContent = lookOf()?.name ?? '';
      pickLine.textContent = e ? `as ${e.name} - ${decorRowSub(e, radiusOf(e), sizeOf(e))}` : DECOR_LOOK_LINE;
      pickPrice.textContent = t('decor.panel.priceFree', 'Free');
    }
    const model = e && e.model != null ? '1' : '0';
    if (preview.dataset.model !== model) preview.dataset.model = model;
    if (mode === 'paint') {
      paintPaintSide();
      paintMarks();
      return;
    }
    if (mode === 'rent') {
      paintRentSide();
    } else if (mode === 'room') {
      paintRoomSide();
    } else if (mode === 'base') {
      paintBaseSide();
    } else {
      const free = sel?.kind === 'own' || mode === 'look' || !!view?.template;
      const why = sel ? decorWhyNot({ price: free ? 0 : priceOf(sel), ready: free || !!view?.ready, gold: view?.gold ?? 0, count: view?.count ?? 0, cap: view?.cap ?? 0, yard: !!view?.yard, hall: !!view?.hall, camp: !!view?.camp }) : null;
      pickWhy.textContent = why ?? '';
      place.disabled = !sel || why !== null;
      const label = mode === 'own' && sel?.looks ? DECOR_LOOK_BUTTON : t('decor.panel.place', 'Place');
      if (place.textContent !== label) place.textContent = label;
    }
    paintMarks();
    const key = e ? e.key : null;
    if (key !== pointedKey) { pointedKey = key; onPoint(e); }
  }

  function paintRoomSide() {
    const it = placedSelected();
    if (!it) {
      pickName.textContent = roomed(view?.placed ?? []).length ? t('decor.panel.pick.placed', 'Choose a placed piece') : t('decor.panel.empty.room', 'Nothing placed in this room yet.');
      pickLine.textContent = '';
      pickPrice.textContent = '';
    } else {
      pickName.textContent = it.name;
      pickLine.textContent = decorPlacedSub(it);
      pickPrice.textContent = it.piece.item ? `Take down: back to ${decorBackTo(it.piece)}` : `Remove: ${decorRefundText(it.piece.paid)} back${view?.hall ? " to the guild's treasury" : ''}${it.piece.station ? ' (the station license is not)' : ''}`;
    }
    lightBtn.textContent = it?.piece.light ? t('decor.panel.room.lightOn', 'Light: on') : t('decor.panel.room.lightOff', 'Light: off');
    storeBtn.textContent = it?.piece.storage ? t('decor.panel.room.storeYes', 'Holds things: yes') : t('decor.panel.room.storeNo', 'Holds things: no');
    removeBtn.textContent = it?.piece.item ? t('decor.panel.act.takeDown', 'Take down') : t('decor.panel.remove', 'Remove');
    if ((it?.piece.id ?? null) !== stationFor) { stationFor = it?.piece.id ?? null; stationArmed = null; stationOffer = DECOR_STATIONS.includes(it?.piece.station) ? it.piece.station : DECOR_STATIONS[0]; }
    const words = decorStationWords(it?.piece, stationOffer, !!it && stationArmed === it.piece.id);
    stationPick.textContent = words.pick;
    stationPick.setAttribute('aria-label', `Station craft: ${words.pick.replace(/^Station: | >$/g, '')}, press for the next`);
    stationBtn.textContent = words.act;
    stationBtn.dataset.what = words.what;
    const door = !!it && decorIsDoor(it.piece);
    stationPick.disabled = !it || !!it.piece.item || it.piece.storage || door;
    stationBtn.disabled = stationPick.disabled;
    moveBtn.disabled = !it;
    renameBtn.disabled = !it;
    dupBtn.disabled = !it || !!it.piece.item;
    turnLeftBtn.disabled = turnRightBtn.disabled = !it || door;
    lightBtn.disabled = !it || door;
    storeBtn.disabled = !it || !!it.piece.item || (it.piece.storage && it.holds) || !!it.piece.station || door;
    accessBtn.textContent = it?.piece ? useLabel(it.piece) : t('decor.panel.useMe', 'Who may use: Me');
    accessBtn.disabled = !it || door || !(it.piece.storage || it.piece.station);
    removeBtn.disabled = !it || it.holds;
    pickWhy.textContent = it?.holds ? DECOR_HOLDS_LINE : '';
  }

  function paintRentSide() {
    const it = rentSelected();
    const rent = view?.rent ?? null;
    pickName.textContent = it ? it.name : (rent?.rows?.length ? t('decor.panel.rent.chooseRoom', 'Choose a room') : '');
    pickLine.textContent = it ? rentRowSub(it, rent?.now ?? 0) : '';
    pickPrice.textContent = it && it.offerable ? `Price: ${rentPriceOf(it)} gold a day` : '';
    for (const b of priceBtns) b.disabled = !it || !it.offerable || !!rent?.busy;
    offerBtn.textContent = it?.offer ? (rentPriceOf(it) === it.offer.price && it.offer.listed ? t('decor.panel.act.offered', 'Offered') : t('decor.panel.act.offerAt', 'Offer at {price} gold a day', { price: rentPriceOf(it) })) : t('decor.panel.act.offerRent', 'Offer to rent');
    offerBtn.disabled = !it || !it.offerable || !!rent?.busy || (!!it.offer && it.offer.listed && rentPriceOf(it) === it.offer.price);
    withdrawBtn.textContent = it?.offer && !it.offer.listed ? t('decor.panel.act.clearIt', 'Clear it') : t('decor.panel.act.stopOffering', 'Stop offering');
    withdrawBtn.disabled = !it?.offer || (!it.offer.listed && !!it.offer.taken) || !!rent?.busy;
    collectBtn.textContent = decorRentDueText(rent?.due ?? 0);
    collectBtn.disabled = !(rent?.due > 0) || !!rent?.busy;
    pickWhy.textContent = rent && !rent.loaded ? t('decor.panel.rent.asking', 'Asking the account service about your rooms...') : it?.offer?.taken ? t('decor.panel.rent.priceNote', 'A new price applies from the next tenant.') : '';
  }

  function paintBaseSide() {
    const it = baseSelected();
    const rows = roomed(view?.base ?? []);
    pickName.textContent = it ? it.name : rows.length ? t('decor.panel.base.choose', 'Choose a piece of this room\'s own furniture') : DECOR_BASE_EMPTY;
    pickLine.textContent = it ? decorBaseSub(it) : '';
    pickPrice.textContent = it || rows.length ? t('decor.panel.base.free', 'Free to take out or put back') : '';
    baseBtn.textContent = it?.hidden ? t('decor.panel.act.putBack', 'Put back') : it?.holds ? t('decor.look.takeOutHolds', 'Take out (moves contents to your pack)') : t('decor.panel.act.takeOut', 'Take out');
    baseBtn.dataset.dficon = it?.hidden ? 'put-back' : 'take-out';
    baseBtn.disabled = !it;
    allOutBtn.disabled = !rows.some((r) => !r.hidden && !r.door);
    allBackBtn.disabled = !rows.some((r) => r.hidden && !r.door);
    pickWhy.textContent = '';
  }

  function paintFoot() {
    if (!view) return;
    const c = `${view.count} of ${view.cap} pieces placed`;
    if (footCount.textContent !== c) footCount.textContent = c;
    const g = `${view.gold} gold to spend (purse and bank)`;
    if (footGold.textContent !== g) footGold.textContent = g;
    const s = view.ready ? '' : `Reading the catalog: ${Math.floor((view.progress ?? 0) * 100)}%`;
    if (footStatus.textContent !== s) footStatus.textContent = s;
    const w = String(view.where ?? '');
    if (whereLine.textContent !== w) whereLine.textContent = w;
    whereLine.hidden = !w;
  }

  function hide() {
    if (!open) return;
    open = false;
    root.dataset.state = 'closed';
    hoverKey = null;
    if (mode === 'paint') paintLook = null;
    unregister();
    unregister = () => {};
    onClose();
  }

  search.addEventListener('input', () => { f.text = String(search.value ?? ''); redraw(); });
  close.addEventListener('click', () => hide());
  sideFav.addEventListener('click', () => {
    const sel = selected();
    if (!sel?.key || sel.kind === 'own' || sideFav.disabled) return;
    toggleDecorFavourite(sel.key);
    redraw();
  });
  sideHot.addEventListener('click', () => {
    const sel = selected();
    if (!sel?.key || sel.kind === 'own' || sideHot.disabled) return;
    onHot(sel.key);
    redraw();
  });
  place.addEventListener('click', () => {
    const sel = selected();
    if (!sel || place.disabled) return;
    if (mode === 'own' && sel.looks) { chooseLook(sel.key); return; }
    const furn = mode === 'look' ? lookOf() : null;
    hide();
    if (furn) onPlaceLook(furn, sel); else onPlace(sel);
  });
  const onKey = (e) => {
    if (!open || e.code !== 'Escape' || isTextEntryTarget(e.target)) return;
    e.preventDefault();
    e.stopImmediatePropagation?.();
    hide();
  };
  win?.addEventListener?.('keydown', onKey, true);

  let slot = null;
  const makeSlot = () => ({
    isChoiceWindow: true,
    get done() { return !open; },
    input(code) { if (code === 'Escape') hide(); },
    click() {}, wheel() {}, hover() {}, tick() {}, draw() {},
    dispose() { hide(); },
  });

  return {
    root,
    open(v) {
      if (!alive) return null;
      view = v;
      open = true;
      root.dataset.state = 'open';
      pointedKey = undefined;
      unregister = registerOverlay(() => hide());
      slot = makeSlot();
      redraw();
      paintFoot();
      return slot;
    },
    update(v) {
      if (!alive || !open) return;
      view = v;
      if (signature() !== listSig) redraw();
      paintFoot();
    },
    close: hide,
    isOpen: () => open,
    pointed: () => (open ? shown() : null),
    previewRect: () => (open && preview.getBoundingClientRect ? preview.getBoundingClientRect() : null),
    previewCanvas: () => previewGl,
    cardRect: () => (open && card.getBoundingClientRect ? card.getBoundingClientRect() : null),
    select(key) { selectedKey = key; if (open) redraw(); },
    showRent() { if (mode === 'rent') redraw(); else setMode('rent'); },
    mode: () => mode,
    showRoom(id = null) { placedId = id ?? placedId; if (mode === 'room') redraw(); else setMode('room'); },
    showOwn(key = null) { ownKey = key ?? ownKey; if (mode === 'own') redraw(); else setMode('own'); },
    showLook(key, look = null) { ownKey = key; chooseLook(key, look); },
    selectedKey: () => selectedKey,
    destroy() {
      if (!alive) return;
      alive = false;
      open = false;
      watcher?.disconnect();
      unregister();
      win?.removeEventListener?.('keydown', onKey, true);
      root.remove?.();
    },
  };
}

export const DECOR_KEYS_WORD = 'Keys';
const DECOR_BAR_ICONS = Object.freeze({ place: 'place', turnLeft: 'turn-left', turnRight: 'turn-right', raise: 'up', lower: 'down',
  smaller: 'smaller', bigger: 'bigger', grid: 'grid', preview: 'decorate', catalog: 'list', back: 'back' });
export function decorBarKeys(touch, sized = true) {
  if (touch) return [['Fly', t('decor.bar.keys.flyTouch', 'the stick, and hold Fly up or Fly down')], ['Look', t('decor.bar.keys.lookTouch', 'drag to aim where the piece is placed')], ['Hold', t('decor.bar.keys.holdTouch', 'Preview holds it under the gizmo: drag a handle to slide, raise, turn or size it')]];
  return [['Fly', t('decor.bar.keys.fly', 'walk keys, Jump up, Crouch down, Run faster')], ['Look', t('decor.bar.keys.look', 'mouse')],
    ['Turn', t('decor.bar.keys.turn', 'wheel or Turn Left/Right (Shift for fine turns, or turn a picture halfway around to flip it)')], ['Raise/lower', t('decor.bar.keys.raise', 'Float Up/Down')],
    ['Nudge', t('decor.bar.keys.nudge', 'Numpad 4, 6, 8, and 2 (Shift or Ctrl for fine steps, or one grid step when the grid is on)')],
    ...(sized ? [['Size', '- and =']] : []), ['Grid', t('decor.bar.keys.grid', '/ (0.25 m, 15 degrees, 10%; hold Shift while dragging for fine)')], ['Place', t('decor.bar.keys.placeNow', 'Interact (or Enter while held)')],
    ['Hold', t('decor.bar.keys.hold', 'click to hold it under the gizmo. Drag the gold arrows to slide, the teal one to raise, the violet ring to turn and the rune to resize. Click the floor to move it. Use the right mouse button to look around.')],
    ['Back', t('decor.bar.keys.back', 'right click or Escape')]];
}

/** @param {{ on: Record<string, (dir?: number) => void>, touch?: boolean, doc?: any }} opts */
export function createDecorBar({ on, touch = false, doc = document }) {
  injectStyle(doc);
  const el = maker(doc);
  const root = el('div', `dfdecor-bar${touch ? ' touch' : ''}`);
  root.dataset.up = '0';
  root.dataset.keys = '0';
  const what = el('div', 'dfdecor-bar-what');
  const tally = el('div', 'dfdecor-bar-count');
  const keys = el('div', 'dfdecor-bar-keys');
  const drawKeys = (sized) => keys.replaceChildren(...decorBarKeys(touch, sized).map(([name, how]) => {
    const k = el('span', 'dfdecor-key');
    k.append(el('b', '', `${name}:`), el('span', '', ` ${how}`));
    return k;
  }));
  drawKeys(true);
  const why = el('div', 'dfdecor-bar-why');
  const btns = el('div', 'dfdecor-bar-btns');
  const b = (label, key, cls = 'dfdecor-chip') => {
    const n = el('button', cls, label);
    n.type = 'button';
    if (DECOR_BAR_ICONS[key]) n.dataset.dficon = DECOR_BAR_ICONS[key];
    n.addEventListener('click', () => on[key]?.());
    return n;
  };
  const grid = b('Grid', 'grid');
  const preview = b('Preview', 'preview');
  const catalog = b('Catalogue', 'catalog');
  catalog.hidden = true;
  const confirm = b('Confirm', 'confirm', 'dfdecor-btn');
  const discard = b('Discard', 'discard');
  const send = b(t('decor.template.send', 'Send to owner'), 'send', 'dfdecor-btn');
  confirm.hidden = true;
  discard.hidden = true;
  send.hidden = true;
  let flyDir = 0;
  const flyTo = (dir) => { if (dir !== flyDir) { flyDir = dir; on.fly?.(dir); } };
  const hold = (label, dir) => {
    const n = el('button', 'dfdecor-chip', label);
    n.type = 'button';
    n.dataset.dficon = dir > 0 ? 'up' : 'down';
    n.addEventListener('pointerdown', (e) => { try { n.setPointerCapture?.(e.pointerId); } catch { } flyTo(dir); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) n.addEventListener(t, () => { if (flyDir === dir) flyTo(0); });
    return n;
  };
  const smaller = b('Smaller', 'smaller'), bigger = b('Bigger', 'bigger');
  const seps = [];
  const sep = () => { const s = el('span', 'dfdecor-bar-sep'); seps.push(s); return s; };
  const place = b('Place', 'place', 'dfdecor-btn');
  const turnLeft = b(t('decor.panel.act.turnLeft', 'Turn left'), 'turnLeft'), turnRight = b(t('decor.panel.act.turnRight', 'Turn right'), 'turnRight');
  const raise = b('Raise', 'raise'), lower = b('Lower', 'lower');
  const nudgeLeft = b(t('decor.bar.nudgeLeft', 'Nudge left'), 'nudgeLeft'), nudgeRight = b(t('decor.bar.nudgeRight', 'Nudge right'), 'nudgeRight');
  const nudgeAway = b(t('decor.bar.nudgeAway', 'Nudge away'), 'nudgeAway'), nudgeBack = b(t('decor.bar.nudgeBack', 'Nudge back'), 'nudgeBack');
  const flightBtns = [place, turnLeft, turnRight, raise, lower, nudgeLeft, nudgeRight, nudgeAway, nudgeBack, smaller, bigger, grid, preview];
  btns.append(place, sep(), turnLeft, turnRight, sep(), raise, lower, sep(), nudgeLeft, nudgeRight, nudgeAway, nudgeBack, sep(), smaller, bigger, grid, preview);
  if (touch) btns.append(hold(t('decor.bar.flyUp', 'Fly up'), 1), hold(t('decor.bar.flyDown', 'Fly down'), -1));
  const keysChip = el('button', 'dfdecor-chip dfdecor-keys-toggle', DECOR_KEYS_WORD);
  keysChip.type = 'button';
  keysChip.dataset.dficon = 'list';
  keysChip.setAttribute('aria-pressed', 'false');
  keysChip.addEventListener('click', () => { const on = root.dataset.keys !== '1'; root.dataset.keys = on ? '1' : '0'; keysChip.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  btns.append(sep(), catalog, confirm, discard, send, b('Back', 'back'), keysChip);
  root.append(what, tally, why, btns, keys);
  swallowPresses(root);
  doc.body?.append(root);
  let alive = true;
  return {
    root,
    show({ name, price, priceText = null, why: whyText = null, snap = false, sized = true, preview: frozen = false, browse = false, draft = false, count = null, cap = null, send: sendable = false }) {
      if (!alive) return;
      const tail = priceText != null ? priceText : decorPriceText(price);
      const w = tail ? `${name} - ${tail}` : String(name ?? '');
      if (what.textContent !== w) what.textContent = w;
      const n = Number.isSafeInteger(count) && Number.isSafeInteger(cap) ? `${count} of ${cap}` : '';
      if (tally.textContent !== n) tally.textContent = n;
      if (!browse && !!smaller.hidden === sized) { smaller.hidden = !sized; bigger.hidden = !sized; drawKeys(sized); }
      catalog.hidden = !browse;
      confirm.hidden = !draft;
      discard.hidden = !draft;
      send.hidden = !(browse && sendable);
      for (const n of flightBtns) n.hidden = browse ? true : n.hidden;
      if (!browse) for (const n of [place, turnLeft, turnRight, raise, lower, grid, preview]) n.hidden = false;
      for (const s of seps) s.hidden = !!browse;
      const y = whyText ?? '';
      if (why.textContent !== y) why.textContent = y;
      grid.setAttribute('aria-pressed', snap ? 'true' : 'false');
      preview.setAttribute('aria-pressed', frozen ? 'true' : 'false');
      if (root.dataset.up !== '1') root.dataset.up = '1';
    },
    hide() { flyTo(0); if (alive && root.dataset.up !== '0') root.dataset.up = '0'; },
    isUp: () => root.dataset.up === '1',
    destroy() { if (!alive) return; flyTo(0); alive = false; root.remove?.(); },
  };
}

const classSet = (node, c, on) => {
  const parts = String(node.className).split(/\s+/).filter((x) => x && x !== c);
  if (on) parts.push(c);
  node.className = parts.join(' ');
};

export function createDecorHotbar({ onSlot, doc = document, count = 10, keys = [] }) {
  injectStyle(doc);
  const el = maker(doc);
  const root = el('div', 'hb hb-decor hb-float');
  root.dataset.up = '0';
  root.setAttribute('role', 'toolbar');
  const row = el('div', 'hb-row');
  const slots = [];
  const icons = [];
  for (let i = 0; i < count; i++) {
    const n = el('button', 'hb-slot hb-empty');
    n.type = 'button';
    n.dataset.slot = String(i);
    n.dataset.filled = '0';
    const face = el('div', 'hb-face');
    const icon = el('img', 'hb-icon');
    icon.alt = '';
    icon.draggable = false;
    face.append(icon);
    n.append(el('i', 'hb-frame'), face, el('span', 'hb-key', keys[i] || String((i + 1) % 10)));
    n.addEventListener('click', () => onSlot(i));
    slots.push(n);
    icons.push(icon);
    row.append(n);
  }
  root.append(row);
  swallowPresses(root);
  doc.body?.append(root);
  let alive = true;
  return {
    root,
    rect() {
      const r = root.getBoundingClientRect?.();
      return r && r.width > 0 ? r : null;
    },
    show(up, cells, sel, dock) {
      if (!alive) return;
      root.dataset.up = up ? '1' : '0';
      classSet(root, 'on', !!up);
      if (dock) { if (root.parentNode !== dock) dock.append?.(root); }
      else if (root.parentNode && doc.body && root.parentNode !== doc.body) doc.body.append(root);
      classSet(root, 'hb-float', !dock);
      if (!up) return;
      for (let i = 0; i < slots.length; i++) {
        const src = cells?.[i]?.src || '';
        const filled = !!cells?.[i]?.filled;
        if (src) { if (icons[i].getAttribute('src') !== src) icons[i].setAttribute('src', src); }
        else icons[i].removeAttribute('src');
        slots[i].dataset.filled = filled ? '1' : '0';
        classSet(slots[i], 'hb-empty', !filled);
        classSet(slots[i], 'hb-active', i === sel);
      }
    },
    destroy() { if (!alive) return; alive = false; root.remove?.(); },
  };
}
