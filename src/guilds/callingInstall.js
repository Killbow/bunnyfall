// @ts-check
// BUNNYFALL: the calling doors (net/callingLaw.js CALLING_PIECES) as custom models, and the calling rooms' and keepers'
// pictures, registered at boot so a placed door draws before any decorator scan.
import { CALLING_PIECES } from '../net/callingLaw.js';
import { registerCustomModel } from '../world/customModels.js';
import { addVendorTextures, decodePng } from '../render/textureReplacement.js';
import { APP_ROOT } from '../platform/appRoot.js';
import { callingDoorModel, callingDoorRecord } from './callingRoomModel.js';
import { callingRoomTextures, callingKeeperTextures } from './callingRoomArt.js';

/** A keeper's picture supplied by the server's art folder (art/bunnyfall-npcs/<name>.png), or null when none is there. */
async function suppliedKeeper(/** @type {string} */ name) {
  const r = await fetch(new URL(`art/bunnyfall-npcs/${encodeURIComponent(name)}.png`, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href);
  if (!r.ok) return null;
  return decodePng(new Uint8Array(await r.arrayBuffer()));
}

let registered = false;
export function registerCallingArt() {
  if (registered) return 0;
  registered = true;
  for (const piece of CALLING_PIECES) registerCustomModel(piece.model, () => callingDoorModel(callingDoorRecord(piece.tag)), () => true, { climateFree: true });
  return addVendorTextures([...callingRoomTextures(), ...callingKeeperTextures(suppliedKeeper)]);
}
