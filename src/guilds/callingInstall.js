// @ts-check
// BUNNYFALL: the calling doors (net/callingLaw.js CALLING_PIECES) as custom models, and the calling rooms' pictures,
// registered at boot so a placed door draws before any decorator scan.
import { CALLING_PIECES } from '../net/callingLaw.js';
import { registerCustomModel } from '../world/customModels.js';
import { addVendorTextures } from '../render/textureReplacement.js';
import { callingDoorModel, callingDoorRecord } from './callingRoomModel.js';
import { callingRoomTextures } from './callingRoomArt.js';
import { callingRoomsTextures } from './callingRooms/roomArt.js';

let registered = false;
export function registerCallingArt() {
  if (registered) return 0;
  registered = true;
  for (const piece of CALLING_PIECES) registerCustomModel(piece.model, () => callingDoorModel(callingDoorRecord(piece.tag)), () => true, { climateFree: true });
  return addVendorTextures([...callingRoomTextures(), ...callingRoomsTextures()]);
}
