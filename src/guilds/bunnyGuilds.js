// @ts-check
import { isOnlinePage } from '../platform/onlineLane.js';
import { BUNNY_GUILD_LAW } from '../net/bunnyGuildLaw.js';
import { registerCustomFaction, FACTION_TYPES, GUILD_GROUPS, SOCIAL_GROUPS } from '../formats/factionFile.js';
import { t } from '../ui/textManager.js';
import { isFortBlockName } from '../mods/forts/fortSites.js';

export const HOUSES_LEFT = 6;

const RANKS = Object.freeze({
  adventurers: ['Wanderer', 'Sellsword', 'Pathfinder', 'Delver', 'Trailblazer', 'Veteran', 'Vanguard', 'Champion', 'Warden', 'Paragon'],
  bards: ['Busker', 'Minstrel', 'Troubadour', 'Balladeer', 'Lyricist', 'Skald', 'Virtuoso', 'Maestro', 'Loremaster', 'Archbard'],
  cartographers: ['Scribe', 'Surveyor', 'Draughtsman', 'Wayfinder', 'Chartmaker', 'Navigator', 'Geographer', 'Explorer', 'Master Cartographer', 'Grand Cartographer'],
  merchants: ['Peddler', 'Hawker', 'Trader', 'Broker', 'Factor', 'Merchant', 'Financier', 'Magnate', 'Trade Lord', 'Lord'],
  hunters: ['Beater', 'Tracker', 'Trapper', 'Stalker', 'Hunter', 'Huntsman', 'Slayer', 'Beastmaster', 'Master of the Hunt', 'Lodgemaster'],
  apothecaries: ['Herb Gatherer', 'Mortar Hand', 'Mixer', 'Brewer', 'Distiller', 'Apothecary', 'Physician', 'Alchemist', 'Master Apothecary', 'Grand Apothecary'],
  artisans: ['Apprentice', 'Journeyman', 'Craftsman', 'Fabricator', 'Artificer', 'Artisan', 'Master Craftsman', 'Mastersmith', 'Grandmaster', 'Manderville'],
});

const ARMS = Object.freeze({
  adventurers: { field: 'azure', border: 'gold', device: 'swords' },
  bards: { field: 'purpure', border: 'gold', device: 'rose' },
  cartographers: { field: 'teal', border: 'argent', device: 'star' },
  merchants: { field: 'gold', border: 'sable', device: 'scales' },
  hunters: { field: 'vert', border: 'umber', device: 'bow' },
  apothecaries: { field: 'celeste', border: 'argent', device: 'chalice', charge: 'sable' },
  artisans: { field: 'umber', border: 'ochre', device: 'anvil' },
});
export const bunnyHallArms = (/** @type {unknown} */ factionId) => {
  const g = BY_FACTION_ID.get(/** @type {number} */ (factionId));
  return g ? /** @type {Record<string, any>} */ (ARMS)[g.key] ?? null : null;
};
const BY_FACTION_ID = new Map(BUNNY_GUILD_LAW.map((g) => [/** @type {number} */ (g.factionId), g]));

const NAMES = Object.freeze({
  adventurers: () => t('bguild.adventurers.name', 'Adventurers Guild'),
  bards: () => t('bguild.bards.name', "Bards' College"),
  cartographers: () => t('bguild.cartographers.name', "Cartographers' Society"),
  merchants: () => t('bguild.merchants.name', "Merchants' League"),
  hunters: () => t('bguild.hunters.name', "Hunters' Lodge"),
  apothecaries: () => t('bguild.apothecaries.name', "Apothecaries' Guild"),
  artisans: () => t('bguild.artisans.name', "Artisans' Guild"),
});

export const BUNNY_GUILDS = Object.freeze(BUNNY_GUILD_LAW.map((g) => Object.freeze({
  key: g.key, factionId: g.factionId,
  get name() { return /** @type {Record<string, () => string>} */ (NAMES)[g.key]?.() ?? g.name; },
  ranks: Object.freeze([.../** @type {Record<string, string[]>} */ (RANKS)[g.key]]),
})));

const BY_FACTION = new Map(BUNNY_GUILDS.map((g) => [/** @type {number} */ (g.factionId), g]));
const BY_KEY = new Map(BUNNY_GUILDS.map((g) => [/** @type {string} */ (g.key), g]));

export const bunnyGuildOfFaction = (/** @type {unknown} */ factionId) => BY_FACTION.get(/** @type {number} */ (factionId)) ?? null;
export const bunnyGuildOfKey = (/** @type {unknown} */ key) => BY_KEY.get(/** @type {string} */ (key)) ?? null;
export const isBunnyHall = (/** @type {{ factionId?: number } | null | undefined} */ bd) => BY_FACTION.has(bd?.factionId ?? 0);

export const bunnyGuildsOn = (search = undefined) => isOnlinePage(search);

const HOUSE1 = 17, HOUSE4 = 20, PALACE = 16;
const hallCandidate = (/** @type {{ buildingType: number, factionId?: number }} */ d, /** @type {boolean} */ hasRoom) =>
  hasRoom && d.buildingType >= HOUSE1 && d.buildingType <= HOUSE4 && (d.factionId ?? 0) === 0;

// FNV-1a over the numbers, so every client picks the same halls.
function seedOf(/** @type {number[]} */ nums) {
  let h = 0x811c9dc5;
  for (const n of nums) {
    let v = n >>> 0;
    for (let i = 0; i < 4; i++) { h ^= v & 0xff; h = Math.imul(h, 0x01000193) >>> 0; v >>>= 8; }
  }
  return h >>> 0;
}

export const HALL_TIERS = Object.freeze([[50, 4, 6], [25, 2, 4], [12, 1, 2], [8, 0, 1]]);
export const CAPITAL_HOUSES = 40;

export function hallCountOf(/** @type {number} */ houses, /** @type {boolean} */ palace, /** @type {number} */ seed) {
  if (palace && houses >= CAPITAL_HOUSES) return BUNNY_GUILDS.length;
  const tier = HALL_TIERS.find(([least]) => houses >= least);
  if (!tier) return 0;
  const [, lo, hi] = tier;
  return lo + (seed % (hi - lo + 1));
}

/** @param {{ buildingKey: number }[]} houses
 * @param {number} locationIndex
 * @param {{ palace?: boolean }} [o]
 * @returns {Map<number, number>} */
export function bunnyHallPick(houses, locationIndex, { palace = false } = {}) {
  const out = new Map();
  const free = [...new Set(houses.map((h) => h.buildingKey))].sort((a, b) => a - b);
  if (!free.length) return out;
  const seed = seedOf([locationIndex, free.length, free[0], free[free.length - 1]]);
  const count = Math.min(hallCountOf(free.length, palace, seed), free.length - HOUSES_LEFT);
  if (count <= 0) return out;
  const order = [...BUNNY_GUILDS].sort((g1, g2) => seedOf([seed, g1.factionId, 7]) - seedOf([seed, g2.factionId, 7]));
  for (const g of order.slice(0, count)) {
    const at = seedOf([seed, g.factionId]) % free.length;
    out.set(free[at], g.factionId);
    free.splice(at, 1);
  }
  return out;
}

/** @param {Map<any, Array<{ buildingType: number, factionId?: number }>>} merged
 * @param {Array<{ x?: number, y?: number, blockName?: string, dfBlock: any }>} blocks
 * @param {object} opts
 * @param {number} [opts.locationIndex]
 * @param {(block: any, recordIndex: number) => number} opts.keyOf
 * @param {(block: any, recordIndex: number) => boolean} opts.hasRoom
 * @param {(block: any) => number} opts.countOf
 * @param {string} [opts.search] */
export function stampBunnyHalls(merged, blocks, { locationIndex = 0, keyOf, hasRoom, countOf, search = undefined }) {
  if (!bunnyGuildsOn(search)) return 0;
  if (blocks.some((b) => isFortBlockName(b.blockName ?? b.dfBlock?.name))) return 0;   // BUNNYFALL: a fort town holds no guild halls
  /** @type {{ buildingKey: number, rec: { factionId?: number } }[]} */
  const houses = [];
  let palace = false;
  for (const b of blocks) {
    const list = merged.get(b) ?? [];
    const count = Math.min(list.length, countOf(b));
    for (let i = 0; i < count; i++) {
      const d = list[i];
      if (d?.buildingType === PALACE) palace = true;
      if (d && hallCandidate(d, hasRoom(b, i))) houses.push({ buildingKey: keyOf(b, i), rec: d });
    }
  }
  const pick = bunnyHallPick(houses, locationIndex, { palace });
  for (const h of houses) {
    const f = pick.get(h.buildingKey);
    if (f) h.rec.factionId = f;
  }
  return pick.size;
}

const GUILD_HALL = 11;
export const hallTypeOf = (/** @type {{ buildingType?: number, factionId?: number } | null | undefined} */ bd) =>
  (isBunnyHall(bd) ? GUILD_HALL : bd?.buildingType ?? -1);

// Online only, and before the player's dictionary is built at load.
export function installBunnyGuilds(search = undefined) {
  if (!bunnyGuildsOn(search)) return 0;
  let n = 0;
  for (const g of BUNNY_GUILD_LAW) {
    if (registerCustomFaction(g.factionId, { parent: 0, type: FACTION_TYPES.Group, name: g.name, ggroup: GUILD_GROUPS.None, sgroup: SOCIAL_GROUPS.GuildMembers, power: 10 })) n++;
  }
  return n;
}
