// @ts-check
import { inventoryItemImage } from '../items/itemTemplates.js';
import { mintMaterialItem } from '../professions/profItems.js';
import { requestFittedIcon } from './textureCanvas.js';
import { screenDpr, SLOT_BOX } from './iconFit.js';

export const MENU_PICTURE_BOX = SLOT_BOX.row;

export function itemPicture(item, { box = MENU_PICTURE_BOX, onReady = null } = /** @type {any} */ ({})) {
  let img = null;
  try { img = item ? inventoryItemImage(item) : null; } catch { img = null; }
  if (!img?.archive) return null;
  return requestFittedIcon(img.archive, img.record, { box, dpr: screenDpr(), dye: img.dye ?? null, dyeTarget: img.dyeTarget ?? null, onReady });
}

export function materialPicture(key, opts = undefined) {
  let item = null;
  try { item = mintMaterialItem(key); } catch { item = null; }
  return itemPicture(item, opts);
}
