import { isEnhanced } from './uiSkin.js';
import { getPref } from './uiPrefs.js';
import { pageParam } from '../platform/pageQuery.js';

export const enhancedMapOn = () => !!getPref('heldMap');

export const heldMapChosen = () => isEnhanced() && enhancedMapOn();

export const heldMapWorn = () => heldMapChosen() && typeof document !== 'undefined';

const dungeonMapUrlFlat = () => {
  try { return pageParam('dungeonmap') === 'flat'; } catch { return false; }
};
export const dungeonMap3dOn = () => getPref('dungeonMap3d') !== false && !dungeonMapUrlFlat();

const tamrielUrlOff = () => {
  try { return pageParam('tamriel') === 'off'; } catch { return false; }
};
export const tamrielMapOn = () => getPref('tamrielMap') !== false && !tamrielUrlOff();
