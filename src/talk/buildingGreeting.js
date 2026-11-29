import { BUILDING_TYPES } from '../world/buildingNames.js';
import { getInt } from '../platform/settings.js';

export const HOUSE_GREETING_TEXT_ID = 256;

// Faction ids 42 and 108, the two guilds whose houses are not homes. Defined here so this module stays a leaf.
export const GREETING_EXCLUDED_FACTION_IDS = Object.freeze([42, 108]);

// The quality bands are 3/7/13/17, not four apart, so the quality is not divided by four.
export function shopQualityTextId(quality) {
  if (quality <= 3) return 270;
  if (quality <= 7) return 269;
  if (quality <= 13) return 268;
  if (quality <= 17) return 267;
  return 266;
}

export const isGreetingHouse = (buildingType) =>
  buildingType >= BUILDING_TYPES.House1 && buildingType <= BUILDING_TYPES.House4;

export function buildingGreeting({
  buildingType, quality = 0, factionId = 0,
  buildingUnlocked = false, isBrokenIn = false, houseOwned = false, isShop = false,
} = {}) {
  if (buildingUnlocked
    && isGreetingHouse(buildingType)
    && !GREETING_EXCLUDED_FACTION_IDS.includes(factionId)
    && !houseOwned) {
    // A house that was broken into says nothing and never reaches the shop arm.
    return isBrokenIn ? null : { kind: 'house', textId: HOUSE_GREETING_TEXT_ID };
  }
  if (!isShop) return null;
  return { kind: 'shopQuality', textId: shopQualityTextId(quality) };
}

// Setting 0 shows the popup, 1 puts the lines on the HUD, and any other value shows nothing. Only the shop line is
// gated.
export function shopQualityPresentation(setting = getInt('GUI', 'ShopQualityPresentation', 0, 2)) {
  if (setting === 0) return 'popup';
  if (setting === 1) return 'hud';
  return 'none';
}
