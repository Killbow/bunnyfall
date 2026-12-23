// @ts-check
import { createPortalCounter } from '../travel/portalCounter.js';
import { createWardrobeCounter } from '../items/wardrobeCounter.js';
import { isShop } from './shopStock.js';
import { PORTAL_TEXT } from '../travel/portalStone.js';

/** @param {{ say: (line: string) => void, mountInterior: (w: any) => any, mountService: (w: any) => any, work?: () => ({ label: string, onOpen: () => void } | null) }} deps */
export function createShopRows({ say, mountInterior, mountService, work = () => null }) {
  const portalCounter = createPortalCounter({ say, mount: mountInterior });
  const wardrobeCounter = createWardrobeCounter({ mount: mountService });
  function of(/** @type {unknown} */ buildingType) {
    const wardrobe = wardrobeCounter.row(buildingType);
    return {
      ...(isShop(/** @type {number} */ (buildingType)) ? { portal: { label: PORTAL_TEXT.row, onBuy: () => portalCounter.ask() } } : {}),
      ...(wardrobe ? { wardrobe } : {}),
      ...(isShop(/** @type {number} */ (buildingType)) && work() ? { work: work() } : {}),   // BUNNYFALL hall work: help at the counter
    };
  }
  return { of, portalCounter, wardrobeCounter };
}
