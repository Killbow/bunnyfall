import { HOLIDAYS, getHolidayId } from '../world/holidays.js';
import { calculateTradePrice, essentialPrice } from './shopStock.js';
import { dayOfYear } from '../world/gameDate.js';
import { interiorSceneName, addPermanentScene, removePermanentScene } from '../world/sceneCache.js';
import { localizedText, localizedStrings } from '../ui/textManager.js';
import { stampLayout, layoutStampOfMapId, recordStands } from '../world/layoutPins.js';

export const TOO_MANY_DAYS_ID = 16;
export const OFFER_PRICE_ID = 262;
export const HOW_MANY_ADDITIONAL_DAYS_ID = 5100;
export const HOW_MANY_DAYS_ID = 5102;
export { NOT_ENOUGH_GOLD_ID } from '../guilds/guildServiceActions.js';

export const ROOM_FREE_FOR_KNIGHT = 'The room is free for a knight such as you.';
export const ROOM_FREE_HEARTS_DAY = "Room is free due to Heart's Day.";
export const YOU_ARE_NOT_HUNGRY = 'You are not hungry.';
export const roomFreeForKnightText = () => localizedText('roomFreeForKnightSuchAsYou', ROOM_FREE_FOR_KNIGHT);
export const roomFreeHeartsDayText = () => localizedText('roomFreeDueToHeartsDay', ROOM_FREE_HEARTS_DAY);
export const youAreNotHungryText = () => localizedText('youAreNotHungry', YOU_ARE_NOT_HUNGRY);

// The price table is indexed by the picked menu row, so the two arrays stay aligned.
const ALE = 'Ale (1 gold)', BEER = 'Beer (1 gold)', MEAD = 'Mead (2 gold)', WINE = 'Wine (3 gold)',
  BREAD = 'Bread (1 gold)', BROTH = 'Broth (1 gold)', CHEESE = 'Cheese (2 gold)', FOWL = 'Fowl (3 gold)',
  GRUEL = 'Gruel (2 gold)', PIE = 'Pie (2 gold)', STEW = 'Stew (3 gold)';
export const TAVERN_MENU = Object.freeze([ALE, BEER, MEAD, WINE, BREAD, BROTH, CHEESE, FOWL, GRUEL, PIE, STEW]);
export const TAVERN_PRICES = Object.freeze([1, 1, 2, 3, 1, 1, 2, 3, 2, 2, 3]);
const TAVERN_MENU_LINES = localizedStrings({
  tavernAle: ALE, tavernBeer: BEER, tavernMead: MEAD, tavernWine: WINE,
  tavernBread: BREAD, tavernBroth: BROTH, tavernCheese: CHEESE, tavernFowl: FOWL,
  tavernGruel: GRUEL, tavernPie: PIE, tavernStew: STEW,
});
export const tavernMenuLines = () => Object.values(TAVERN_MENU_LINES);

export const tavernMenuPrice = (index, { online } = {}) => essentialPrice(TAVERN_PRICES[index], { online });
export const tavernMenuLabels = ({ online } = {}) => tavernMenuLines().map((text, i) =>
  text.replace(/\d+(?=\D*\)\s*$)/, String(tavernMenuPrice(i, { online }))));

export const MAX_RENTAL_DAYS = 350;
export const HEARTS_DAY = 46;
export const ROOM_COST_PER_DAY = 7;
export const EAT_INTERVAL_MINUTES = 240;

// The Heart's Day arm tests a span: a stay that starts on or before day 46 and runs past it loses one day's charge.
export function calculateRoomCost(daysToRent, date) {
  const doy = date?.dayOfYear ?? dayOfYear(date);
  const cost = (doy <= HEARTS_DAY && doy + daysToRent > HEARTS_DAY)
    ? ROOM_COST_PER_DAY * (daysToRent - 1)
    : ROOM_COST_PER_DAY * daysToRent;
  return { cost, freeForHeartsDay: cost === 0 };
}

// The room price goes through calculateTradePrice, not calculateCost, so Mercantile and Personality apply.
export const roomPrice = (daysToRent, date, quality, skills, { online } = {}) =>
  essentialPrice(calculateTradePrice(calculateRoomCost(daysToRent, date).cost, quality, skills, false), { online });

// The hour count is a ceiling, so a room with one minute left still reads as one hour.
export const roomRemainingHours = (room, nowMinutes) =>
  (room ? Math.ceil((room.expiryMinutes - nowMinutes) / 60) : -1);

export function removeExpiredRooms(rooms, nowMinutes, sceneCache = null) {
  return rooms.filter((r) => {
    if (roomRemainingHours(r, nowMinutes) >= 1) return true;
    if (sceneCache) removePermanentScene(sceneCache, interiorSceneName(r.mapId, r.buildingKey));
    return false;
  });
}

export const findRentedRoom = (rooms, mapId, buildingKey, inn = true) =>
  rooms.find((r) => r.mapId === mapId && r.buildingKey === buildingKey && recordStands(r))
  ?? (inn ? rooms.find((r) => r.mapId === mapId && !recordStands(r)) : null) ?? null;

export function daysAlreadyRented(room, nowMinutes) {
  if (!room) return 0;
  const days = Math.trunc((room.expiryMinutes - nowMinutes) / (24 * 60));
  return days < 0 ? 0 : days;
}

// The 350-day ceiling is tested before the knight's free-room exemption, so a free room cannot pass it.
export function rentalDecision(input, { room = null, nowMinutes = 0, date, quality = 0, free = false, skills = undefined, online = undefined } = {}) {
  const days = Number.parseInt(input, 10);
  if (!Number.isFinite(days) || days < 1) return { kind: 'ignore' };
  if (days + daysAlreadyRented(room, nowMinutes) > MAX_RENTAL_DAYS) return { kind: 'tooMany', days };
  if (free) return { kind: 'free', days };
  const { cost, freeForHeartsDay } = calculateRoomCost(days, date);
  return {
    kind: 'offer',
    days,
    price: essentialPrice(calculateTradePrice(cost, quality, skills, false), { online }),
    heartsDay: freeForHeartsDay,
  };
}

// A fresh rental stores the bed index, not a position, because building positions are not stable.
export function rentRoom(rooms, { room, days, nowMinutes, mapId, buildingKey, name, bedCount = 1, rolls = Math.random, sceneCache = null }) {
  if (sceneCache) {
    addPermanentScene(sceneCache, interiorSceneName(mapId ?? room?.mapId, buildingKey ?? room?.buildingKey));
  }
  if (room) {
    room.expiryMinutes += 24 * 60 * days;
    if (Number.isFinite(room.nights)) room.nights += days;
    return room;
  }
  const fresh = {
    name,
    mapId,
    buildingKey,
    allocatedBedIndex: Math.floor(rolls() * Math.max(1, bedCount)),
    expiryMinutes: nowMinutes + 24 * 60 * days,
    nights: days,
  };
  stampLayout(fresh, layoutStampOfMapId(mapId));
  rooms.push(fresh);
  return fresh;
}

export const canEat = (lastAteMinutes, nowMinutes) =>
  (nowMinutes - (lastAteMinutes ?? 0)) >= EAT_INTERVAL_MINUTES;

// New Life makes a meal free but it still heals as if bought. Harvest's End halves the price with a floor of 1.
export function eatOrDrink(index, { gold = 0, gameMinutes = 0, online = undefined } = {}) {
  let price = TAVERN_PRICES[index];
  if (price === undefined) return { kind: 'ignore' };
  // DFU judges the holiday with region 0 as a literal, not the player's region, so this takes no region.
  const holiday = getHolidayId(gameMinutes, 0);
  if (holiday === HOLIDAYS.Harvest_End) {
    price >>= 1;
    if (price === 0) price = 1;
  }
  const newLife = holiday === HOLIDAYS.New_Life;
  const cost = essentialPrice(price, { online });
  if (!newLife && gold < cost) return { kind: 'poor' };
  // Healing uses the menu price, so the online half-price meal heals as much.
  return { kind: 'ate', spend: newLife ? 0 : cost, heal: 2 * price };
}

