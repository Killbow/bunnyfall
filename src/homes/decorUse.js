// @ts-check
import { isBedModel } from '../mods/rrRealism.js';
import { classicModelIdOf } from '../world/customModels.js';
import { isHearthFlat } from '../systems/survival/hearth.js';
import { IIL_FIREPLACE_MODELS } from '../render/improvedInteriorLighting.js';
import { HOME_BED_MODELS, HOME_HEARTH_MODELS } from '../world/homeDecorModels.js';
import { RED_LANTERN_BED_MODELS } from '../world/redLanternDecor.js';
import { PROPS_KIT_BED_MODELS } from '../world/propsKitDecor.js';
import { isChairModel } from '../world/chairSeat.js';

export const COOKING_STATION = 'cooking';

// A placed bed is slept in whenever pressed, unlike the room's own beds, which need Roleplay Realism bed sleeping.
export function decorBed(piece) {
  if (!piece || piece.storage || piece.station || piece.model == null) return false;
  return HOME_BED_MODELS.has(Number(piece.model)) || RED_LANTERN_BED_MODELS.has(Number(piece.model)) || PROPS_KIT_BED_MODELS.has(Number(piece.model)) || isBedModel(classicModelIdOf(piece.model));
}

// RP6: a placed chair, bench or throne is sat on as the room's own are (scenes/worldModes.js sitOnChair).
export function decorChair(piece) {
  if (!piece || piece.storage || piece.station || piece.model == null) return false;
  return isChairModel(classicModelIdOf(piece.model));
}

export function decorHearth(piece) {
  if (!piece || piece.storage) return false;
  if (piece.station) return piece.station === COOKING_STATION;
  if (piece.model != null) return HOME_HEARTH_MODELS.has(Number(piece.model)) || IIL_FIREPLACE_MODELS.has(classicModelIdOf(piece.model));
  return Array.isArray(piece.flat) && isHearthFlat(piece.flat[0], piece.flat[1]);
}

export function useDecorPiece(piece, camps, mode, bed, stores = () => false) {
  if (piece?.station === COOKING_STATION && !piece.storage && stores()) return true;
  // A placed fire answers only where the room's own braziers do (`camps.usable`).
  if (decorHearth(piece)) { if (camps.usable?.() !== false) camps.activate('hearth:', mode()); }
  else if (decorBed(piece)) bed();
  else return false;
  return true;
}
