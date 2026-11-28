// @ts-check
import { HOLIDAYS, holidayDayOfYear } from '../world/holidayTables.js';
import { contentOn } from '../mods/contentOff.js';

export const FESTIVALS = Object.freeze([
  Object.freeze({ id: 'witches-2026', fromMs: Date.UTC(2026, 9, 20), toMs: Date.UTC(2026, 10, 8), eveFromMs: Date.UTC(2026, 9, 31), eveToMs: Date.UTC(2026, 10, 1) }),
]);
export const festivalAt = (/** @type {number} */ nowMs) => (contentOn('witchesFestival') && Number.isFinite(nowMs) ? FESTIVALS.find((f) => nowMs >= f.fromMs && nowMs < f.toMs) ?? null : null);
export const festivalOpen = (/** @type {number} */ nowMs) => festivalAt(nowMs) != null;
export const festivalNext = (/** @type {number} */ nowMs) => festivalAt(nowMs) ?? FESTIVALS.find((f) => f.fromMs > nowMs) ?? null;

export const FESTIVAL_NIGHTS = Object.freeze([HOLIDAYS.Witches_Festival, HOLIDAYS.Tales_and_Tallow]);
const NIGHT_DAYS = Object.freeze(FESTIVAL_NIGHTS.map((id) => holidayDayOfYear(id)));
export const FIND_NIGHT_MULT = 2;
export const festivalNight = (/** @type {number} */ dayOfYear) => NIGHT_DAYS.includes(dayOfYear);
export function festivalEve(/** @type {number} */ nowMs) {
  const f = festivalAt(nowMs);
  return !!f && nowMs >= f.eveFromMs && nowMs < f.eveToMs;
}
export const deadWalk = (/** @type {number} */ dayOfYear, /** @type {number} */ nowMs) => festivalNight(dayOfYear) || festivalEve(nowMs);

export const SOUL_CAKE_TEMPLATE = 2000;
export const HEARTH_OFFERING_TEMPLATE = 2001;

export const FIND_SOURCES = Object.freeze({
  foe: Object.freeze({ p: 0.25, n: 1 }),
  undead: Object.freeze({ p: 0.5, n: 1 }),
  daedra: Object.freeze({ p: 0.5, n: 1 }),
  elite: Object.freeze({ p: 1, n: 2 }),
  gather: Object.freeze({ p: 0.2, n: 1 }),
  make: Object.freeze({ p: 0.3, n: 1 }),
  loot: Object.freeze({ p: 0.3, n: 1 }),
  tavern: Object.freeze({ p: 1, n: 2 }),
  sea: Object.freeze({ p: 0.5, n: 2 }),
  world: Object.freeze({ p: 1, n: 2 }),
  endgame: Object.freeze({ p: 1, n: 4 }),
});
export const isFindSource = (/** @type {unknown} */ s) => typeof s === 'string' && Object.hasOwn(FIND_SOURCES, s);
export const FIND_ASKS_PER_DAY = 1500;
export const FIND_CAKES_PER_DAY = 120;
export const findCount = (/** @type {string} */ source, /** @type {number} */ dayOfYear, nowMs = NaN) => (isFindSource(source) ? FIND_SOURCES[source].n * (deadWalk(dayOfYear, nowMs) ? FIND_NIGHT_MULT : 1) : 0);

export const OFFERING_STOCK_MAX = 60;
export const OFFERING_FILL = 10;
export const OFFERING_TAKE = 1;
export const HEARTHKEEPER_GIVEN = 25;
export const SOULCAKE_TAKEN = 10;

export const QL_STARWARDEN_CAKES = 30;

export const WYRD_PIECE_IDS = Object.freeze([
  'wyrd-hood', 'wyrd-right-mantle', 'wyrd-left-mantle', 'wyrd-robe', 'wyrd-gloves', 'wyrd-greaves', 'wyrd-boots', 'wyrd-hearthward', 'wyrd-athame',
]);
export const FESTIVAL_CARD_IDS = Object.freeze(['warlock', 'thaumaturge', 'glenmoril-witch', 'demonologist', 'tales-and-tallows', 'spectre-of-lysandus']);
export const FESTIVAL_ICONS = Object.freeze(['tallowskull', 'twinmoons', 'wyrdcauldron', 'soulcake']);
const ware = (/** @type {string} */ kind, /** @type {string} */ key, /** @type {number} */ price) => Object.freeze({ id: `${kind}:${key}`, kind, key, price });
export const FESTIVAL_WARES = Object.freeze([
  ware('title', 'witchwarden', 60),
  ware('aura', 'witchfire', 150),
  ware('icon', 'tallowskull', 40),
  ware('icon', 'twinmoons', 40),
  ware('icon', 'wyrdcauldron', 40),
  ware('item', 'offering', 5),
  ...WYRD_PIECE_IDS.map((id) => ware('piece', id, id === 'wyrd-athame' ? 60 : id === 'wyrd-robe' ? 50 : 40)),
  ...FESTIVAL_CARD_IDS.map((id) => ware('card', id, id === 'spectre-of-lysandus' ? 45 : 20)),
]);
export const wareById = (/** @type {unknown} */ id) => (typeof id === 'string' ? FESTIVAL_WARES.find((w) => w.id === id) ?? null : null);
export const bowlWare = (/** @type {{ kind: string, key?: string } | null} */ w) => w != null && w.kind === 'item' && w.key === 'offering';
export const accountWare = (/** @type {{ kind: string } | null} */ w) => w != null && (w.kind === 'title' || w.kind === 'aura' || w.kind === 'icon');
export const festivalWaresHeld = (/** @type {unknown} */ col) => (typeof col === 'string' ? col.split(' ').filter((id) => accountWare(wareById(id))) : []);
export const SALE_RID_RE = /^[0-9a-f]{12}$/;
