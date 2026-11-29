import { heldMapWorn, heldMapChosen } from './mapSkin.js';
import {
  TravelMapWindow, preloadTravelMapArt, travelMapArtLoaded, travelMapPickerData, canFindPlace, placePixelMemo,
} from './travelMapWindow.js';
import { HeldMapWindow } from './heldMap.js';
import { noteFirstUse } from './tutorials.js';

export { preloadTravelMapArt, travelMapArtLoaded, travelMapPickerData, canFindPlace, placePixelMemo };

export function travelMapDoorReady() {
  return heldMapChosen() || travelMapArtLoaded();
}

export function createTravelMapWindow(deps = {}) {
  noteFirstUse('travel-map');
  if (heldMapWorn()) {
    return new HeldMapWindow(deps);
  }
  return travelMapArtLoaded() ? new TravelMapWindow(deps) : null;
}
