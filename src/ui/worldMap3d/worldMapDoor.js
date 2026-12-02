// @ts-check
// Which map the travel key opens first: the 3D World Map when the enhanced skin and its Features switch (`world-map-3d`,
// pref `worldMap3d`, on unless turned off) are on and the browser has WebGL2; otherwise the Held Map, as before. Each
// map has a button to the other (the World Map's "Parchment map", the Held Map's "3D map"), so the switch only picks
// which one comes first.
import { isEnhanced } from '../uiSkin.js';
import { getPref } from '../uiPrefs.js';
import { pageParam } from '../../platform/pageQuery.js';
import { createWorldMapWindow } from './worldMapWindow.js';
import { tradeBook } from '../../trade/overland/tradeBook.js';
import { worldMinutes } from '../../world/worldTick.js';

let webgl2 = /** @type {boolean|null} */ (null);
const hasWebGl2 = () => {
  if (webgl2 !== null) return webgl2;
  try { webgl2 = !!globalThis.WebGL2RenderingContext && !!document.createElement('canvas').getContext('webgl2'); } catch { webgl2 = false; }
  return webgl2;
};
const urlOff = () => { try { return pageParam('worldmap') === 'held'; } catch { return false; } };

export const worldMap3dChosen = () => isEnhanced() && getPref('worldMap3d') !== false && !urlOff();
export const worldMap3dWorn = () => typeof document !== 'undefined' && worldMap3dChosen() && hasWebGl2();
/** The World Map can be shown here at all, whichever map the switch puts first. */
export const worldMap3dOffered = () => typeof document !== 'undefined' && isEnhanced() && !urlOff() && hasWebGl2();

/**
 * The place a World Map "Set out" hands to the Held Map (toggleTravelMap's gotoPlace).
 * @param {{ name: string, regionName: string }} place
 */
export const heldMapGotoOf = (place) => ({ siteDetails: { regionName: place.regionName, locationName: place.name } });

let parchmentNext = false, worldMapNext = false;
/** True once after the World Map's "Parchment map" button, so the travel key's next open is the Held Map. */
export const takeParchment = () => { const v = parchmentNext; parchmentNext = false; return v; };
/** True once after the Held Map's "3D map" button, so the travel key's next open is the World Map. */
export const takeWorldMap = () => { const v = worldMapNext; worldMapNext = false; return v; };
/** Whether this open of the travel key shows the World Map: a button's word first, else the switch. */
export const worldMapThisOpen = () => {
  const parchment = takeParchment(), world = takeWorldMap();
  if (world) return worldMap3dOffered();
  return !parchment && worldMap3dWorn();
};
/** townTalk drops a done overlay on a later tick, and refuses a new map until then; reopening retries meanwhile. */
const REOPEN_MS = 60, REOPEN_TRIES = 25;

/**
 * What the host adds to the Held Map's deps for the World Map: the landforms law, the trade book, and the two ways
 * back to the Held Map (`reopen` is the host's toggleTravelMap).
 * @param {{ landform: boolean, reopen: (gotoPlace?: any) => any, busy?: () => boolean }} o `busy` is the host's overlayActive
 */
export function worldMapExtras({ landform, reopen, busy = () => false }) {
  const retry = (open, n = REOPEN_TRIES) => setTimeout(() => { if (busy() && n > 1) retry(open, n - 1); else open(); }, REOPEN_MS);
  return {
    worldMap: true,
    landforms: !!landform,
    tradeInvested: () => tradeBook().invested(),
    tradeRumors: () => tradeBook().heardRumors(),
    tradeToday: () => Math.floor(worldMinutes() / 1440),
    hideouts: () => [],
    onSetOut: (place) => retry(() => reopen(heldMapGotoOf(place))),
    onParchment: () => { parchmentNext = true; retry(() => reopen()); },
    /** Runs `f` once the map's window is gone (the Overworld button: the view drops itself under a window). @param {() => void} f */
    afterClose: (f) => retry(f),
  };
}

/**
 * What the host adds to the Held Map's deps: its "3D map" button, while the World Map can be shown here.
 * @param {{ reopen: () => any, busy?: () => boolean }} o
 */
export function heldMapExtras({ reopen, busy = () => false }) {
  if (!worldMap3dOffered()) return {};
  const retry = (n = REOPEN_TRIES) => setTimeout(() => { if (busy() && n > 1) retry(n - 1); else reopen(); }, REOPEN_MS);
  return { onWorldMap: () => { worldMapNext = true; retry(); } };
}

export { createWorldMapWindow };
