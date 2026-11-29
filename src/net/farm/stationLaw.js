// @ts-check
import { MOBILE_TYPES as M } from '../../characters/mobileTypes.js';

export const STATION_MAX = 6, STATION_PER_CHARACTER = 4, STATION_POSTS = 6;
export const HERD_KEEP = 5, HERD_KEEP_MAX = 20;
export const PLOUGH_BEDS = 6, GLASS_BEDS = 4, TRUFFLE_CHANCE = .2, TRUFFLE_MAX = .6, DAILY_BANK_DAYS = 3;
export const TRUFFLE = 'food:truffle', SILK = 'hide:spider';
const DEX = Object.freeze({ Bat: 260, Wolf: 262, SnowWolf: 263, HellHound: 264, Boar: 278 });

/** @typedef {'herd'|'plough'|'truffle'|'silk'|'guano'|'compost'|'glass'|'ward'|'pest'} StationRole */
export const STATION_KINDS = Object.freeze(/** @type {Record<number, { key: string, role: StationRole }>} */ ({
  [M.GrizzlyBear]: { key: 'grizzly', role: 'plough' },
  [M.SabertoothTiger]: { key: 'sabertooth', role: 'ward' },
  [M.Spider]: { key: 'spider', role: 'silk' },
  [M.GiantScorpion]: { key: 'scorpion', role: 'pest' },
  [M.Werewolf]: { key: 'werewolf', role: 'herd' },
  [M.Wereboar]: { key: 'wereboar', role: 'truffle' },
  [M.Dragonling]: { key: 'dragonling', role: 'glass' },
  [M.Dragonling_Alternate]: { key: 'dragonling', role: 'glass' },
  [M.Rat]: { key: 'rat', role: 'compost' },
  [M.GiantBat]: { key: 'bat', role: 'guano' },
  [DEX.Bat]: { key: 'bat', role: 'guano' },
  [DEX.Wolf]: { key: 'wolf', role: 'herd' },
  [DEX.SnowWolf]: { key: 'snowwolf', role: 'herd' },
  [DEX.HellHound]: { key: 'hound', role: 'herd' },
  [DEX.Boar]: { key: 'boar', role: 'truffle' },
}));
export const stationKind = (mobileType) => (Number.isInteger(mobileType) ? STATION_KINDS[mobileType] ?? null : null);
export const isStationBeast = (mobileType) => !!stationKind(mobileType);
export const KIND_WORDS = Object.freeze({ grizzly: 'grizzly bear', sabertooth: 'sabertooth tiger', spider: 'spider', scorpion: 'giant scorpion', werewolf: 'werewolf', wereboar: 'wereboar', dragonling: 'dragonling', rat: 'rat', bat: 'bat', wolf: 'wolf', snowwolf: 'snow wolf', hound: 'hell hound', boar: 'boar' });
export const ROLE_WORDS = Object.freeze({ herd: 'minding the herd', plough: 'ploughing', truffle: 'rooting for truffles', silk: 'spinning silk', guano: 'roosting over the beds', compost: 'turning the compost', glass: 'warming the greenhouse', ward: 'keeping the prowlers off', pest: 'watching for blight' });
const ARTS = Object.freeze(['mending', 'warding', 'warcry', 'siphon', 'barrage', 'nova']);

export const rankScale = (rank) => 1 + .2 * (Math.max(1, Math.min(5, Math.floor(Number(rank)) || 1)) - 1);

/** @returns {any[]} */
export const stationsOf = (garden) => (Array.isArray(garden?.stations) ? garden.stations : []);
const ofRole = (garden, role) => stationsOf(garden).filter((s) => STATION_KINDS[s.kind]?.role === role);
const roleScale = (garden, role) => ofRole(garden, role).reduce((n, s) => n + rankScale(s.rank), 0);

export const herdKeep = (garden) => Math.min(HERD_KEEP_MAX, HERD_KEEP * roleScale(garden, 'herd'));
export const birdsWarded = (garden) => ofRole(garden, 'herd').length > 0;
export const ploughReady = (garden) => ofRole(garden, 'plough').length > 0;
export const truffleChance = (garden) => Math.min(TRUFFLE_MAX, TRUFFLE_CHANCE * roleScale(garden, 'truffle'));
export const guanoCare = (garden) => { const bats = ofRole(garden, 'guano'); return !bats.length ? 0 : bats.some((s) => s.rank >= 4) ? 2 : 1; };
export const greenhouse = (garden) => ofRole(garden, 'glass').length > 0;
export const glassBedsIn = (garden) => Object.values(garden?.beds ?? {}).filter((b) => b?.crop && b.glass === 1).length;
export const glassRoom = (garden) => greenhouse(garden) && glassBedsIn(garden) < GLASS_BEDS;

export function truffleRoll(mapId, bed, nowS) {
  let h = (Math.imul((mapId >>> 0) || 1, 0x9e3779b1) ^ Math.imul(bed | 0, 0x85ebca6b) ^ Math.imul(Math.floor(nowS) | 0, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
export function harvestExtras(garden, harvest, mapId, bed, nowS) {
  if (harvest.crop !== 'mushroom') return [];
  const p = truffleChance(garden);
  return p > 0 && truffleRoll(mapId, bed, nowS) < p ? [{ material: TRUFFLE, qty: 1 }] : [];
}

export function stationDaily(garden, nowS) {
  const stations = stationsOf(garden);
  if (!stations.length) return { garden, deposit: [] };
  const day = Math.floor(nowS / 86400), last = Number.isSafeInteger(garden.stationDay) ? garden.stationDay : day;
  const days = Math.max(0, Math.min(DAILY_BANK_DAYS, day - last));
  if (last === day && garden.stationDay === day) return { garden, deposit: [] };
  const next = structuredClone(garden); next.stationDay = day;
  const deposit = [];
  if (days > 0) {
    const silk = Math.round(days * roleScale(garden, 'silk'));
    if (silk > 0) deposit.push({ material: SILK, qty: silk });
    const heaps = Math.round(days * roleScale(garden, 'compost'));
    if (heaps > 0) next.manure = Math.min(20, (next.manure ?? 0) + heaps);
  }
  return { garden: next, deposit };
}

const okEntry = (s) => !!s && typeof s === 'object'
  && typeof s.player === 'string' && s.player.length >= 1 && s.player.length <= 64
  && typeof s.character === 'string' && s.character.length >= 1 && s.character.length <= 64
  && typeof s.revenantId === 'string' && s.revenantId.length >= 1 && s.revenantId.length <= 64
  && Number.isSafeInteger(s.kind) && !!STATION_KINDS[s.kind]
  && typeof s.name === 'string' && s.name.length >= 1 && s.name.length <= 60
  && Number.isSafeInteger(s.rank) && s.rank >= 1 && s.rank <= 5
  && (s.art === null || s.art === undefined || (typeof s.art === 'string' && ARTS.includes(s.art)))
  && Number.isSafeInteger(s.post) && s.post >= 0 && s.post < STATION_POSTS
  && Number.isFinite(s.since) && s.since >= 0;
export function validStations(garden) {
  if (garden.stationDay !== undefined && !(Number.isSafeInteger(garden.stationDay) && garden.stationDay >= 0)) return false;
  if (garden.stations === undefined) return true;
  const list = garden.stations;
  return Array.isArray(list) && list.length <= STATION_MAX && list.every(okEntry)
    && new Set(list.map((s) => s.post)).size === list.length && new Set(list.map((s) => s.revenantId)).size === list.length;
}

export const characterStationed = (gardens, character) => gardens.reduce((n, g) => n + stationsOf(g).filter((s) => s.character === character).length, 0);

export function stepFarmStation(garden, { act, who, character, revenantId, kind, name, rank, art, post, elsewhere = 0 }, nowS) {
  const list = stationsOf(garden);
  if (act === 'recall') {
    const at = list.findIndex((s) => s.revenantId === revenantId);
    if (at < 0) return { error: 'farm-station-none' };
    if (list[at].player !== who || list[at].character !== character) return { error: 'farm-station-theirs' };
    const next = structuredClone(garden); next.stations = list.filter((_, i) => i !== at);
    if (!next.stations.length) delete next.stations;
    return { garden: next, worked: [], recalled: { revenantId, name: list[at].name } };
  }
  if (act !== 'station') return { error: 'farm-station-bad' };
  const entry = { player: String(who ?? ''), character: String(character ?? ''), revenantId, kind, name: typeof name === 'string' ? name.trim().slice(0, 60) : name, rank, art: art ?? null, post, since: Math.floor(nowS) };
  if (!okEntry(entry)) return { error: 'farm-station-bad' };
  if (list.some((s) => s.revenantId === revenantId)) return { error: 'farm-station-bad' };
  if (list.some((s) => s.post === post)) return { error: 'farm-station-post' };
  if (list.length >= STATION_MAX) return { error: 'farm-station-full' };
  if (list.filter((s) => s.character === character).length + Math.max(0, elsewhere | 0) >= STATION_PER_CHARACTER) return { error: 'farm-station-limit' };
  const next = structuredClone(garden); next.stations = [...list, entry];
  if (!list.length || !Number.isSafeInteger(next.stationDay)) next.stationDay = Math.floor(nowS / 86400);
  return { garden: next, worked: [], station: entry };
}

export function pruneStations(garden, isMember) {
  const list = stationsOf(garden), kept = list.filter((s) => isMember(s.player, s.character));
  if (kept.length === list.length) return garden;
  const next = structuredClone(garden);
  if (kept.length) next.stations = kept; else delete next.stations;
  return next;
}
