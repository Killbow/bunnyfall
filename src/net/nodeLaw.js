// @ts-check
import { gateHash } from './gateLaw.js';
import { skyClassicMinutes } from './skyLaw.js';
import { CLIMATES, REGION_NAMES } from '../formats/mapsTables.js';
import { SEASONS, seasonValue, dateFromClassicMinutes } from '../world/gameDate.js';
import { basketBlock, BASKET_BLOCKS } from '../professions/foragingCore.js';
import {
  herbKey, materialOf, foodKey, WRIT_UNITS, WRIT_TIER_WEIGHTS, writPay, writRenown, minedMaterial, CUT_RATIO,
  DEEP_DELVER_MULT, GEM_CHANCE, PROSPECTOR_GEM, HEARTWOOD_CHANCE, FORESTER_MULT, RESIN_CHANCE, CHARCOAL_BURNER_RESIN, RESIN, HEARTWOOD,
  HIDE_YIELD, ACT_YIELD_MAX, PART_CHANCE, BUTCHERY,
  PEARL, SLAUGHTERFISH_SCALES, SCHOOL_FISH, FISH_CHANCE,
} from './professionLaw.js';
import { kingdomOf, FREE_LANDS, MARCH_REGIONS, isMarch } from './kingdomLaw.js';
import { onBayOrEther } from '../world/ethericSea.js';
import { banthaAreaHas } from '../world/jungle/banthaArea.js';
import { cveinKey, MINE_RESET_MAX } from './mine/mineVeins.js';
import { contentOn } from '../mods/contentOff.js';
import { rainKey, RAIN_KEY_RE } from './rainLaw.js';

// A pixel's nodes on a day are a hash of the pixel and the UTC day, so every client and the service agree on them.
// Changing NODE_SALT moves every node in the world.
export const NODE_SALT = 0x5e3d;
export const WRIT_SALT = 0x3c17;
export const NODE_KINDS = Object.freeze({ tree: 1, herb: 2, vein: 3, boulder: 4, dvein: 5, cvein: 6 });

const counts = (tree, herb, vein, boulder) => Object.freeze({ tree, herb, vein, boulder });
export const NODE_COUNTS = Object.freeze({
  [CLIMATES.Woodlands]: counts(12, 8, 4, 3),
  [CLIMATES.MountainWoods]: counts(10, 6, 6, 4),
  [CLIMATES.Mountain]: counts(4, 4, 12, 5),
  [CLIMATES.HauntedWoodlands]: counts(8, 8, 4, 3),
  [CLIMATES.Swamp]: counts(6, 10, 2, 0),
  [CLIMATES.Rainforest]: counts(12, 10, 2, 0),
  [CLIMATES.Subtropical]: counts(8, 8, 4, 3),
  [CLIMATES.Desert]: counts(0, 6, 10, 5),
  [CLIMATES.Desert2]: counts(0, 6, 10, 5),
});
export const nodeCount = (climate, kind) => NODE_COUNTS[climate]?.[kind] ?? 0;
export const NODE_TIER_WEIGHTS = Object.freeze([40, 25, 15, 10, 6, 4]);

const row = (...t) => Object.freeze(t);
export const HERB_TABLES = Object.freeze({
  [CLIMATES.Woodlands]: Object.freeze([row(9, 18, 10, 11), row(16, 17, 19, 20, 23), row(25, 26)]),
  [CLIMATES.MountainWoods]: Object.freeze([row(14, 18, 15), row(12), row(22)]),
  [CLIMATES.Mountain]: Object.freeze([row(14, 8), row(13), row(26)]),
  [CLIMATES.HauntedWoodlands]: Object.freeze([row(8, 12), row(21, 24), row(27)]),
  [CLIMATES.Swamp]: Object.freeze([row(12, 13, 9), row(28), row(24)]),
  [CLIMATES.Rainforest]: Object.freeze([row(28, 15), row(27, 31, 10), row(22)]),
  [CLIMATES.Subtropical]: Object.freeze([row(29, 30, 11), row(31, 28), row(25)]),
  [CLIMATES.Desert]: Object.freeze([row(32, 8), row(30, 29), row(25)]),
  [CLIMATES.Desert2]: Object.freeze([row(32, 8), row(30, 29), row(25)]),
});
export const HERB_TIERS = 3;
export function herbTier(templateIndex) {
  let best = null;
  for (const table of Object.values(HERB_TABLES)) {
    for (let t = 0; t < table.length; t++) if (table[t].includes(templateIndex) && (best === null || t + 1 < best)) best = t + 1;
  }
  return best;
}
export const material = (key) => materialOf(key, herbTier);

export const HERB_FLOWERS = Object.freeze([10, 11]);
export const HERB_ROSES = Object.freeze([19, 20, 21, 22]);
export const HERB_POPPIES = Object.freeze([23, 24, 25, 26]);
export const HERB_BERRIES = Object.freeze([15, 16, 17]);
export const WINTER_BARE = Object.freeze([...HERB_FLOWERS, ...HERB_ROSES, ...HERB_POPPIES, ...HERB_BERRIES]);
export const SPRING_BLOOM = Object.freeze([...HERB_FLOWERS, ...HERB_ROSES, ...HERB_POPPIES]);
export const AUTUMN_FRUIT = HERB_BERRIES;
export const SEASON_MULT = 1.5;
export const OFF_SEASON_MULT = 0.5;
export const herbInSeason = (templateIndex, season) => season !== SEASONS.Winter || !WINTER_BARE.includes(templateIndex);
export const herbSeasonMult = (templateIndex, season) =>
  ((season === SEASONS.Spring && SPRING_BLOOM.includes(templateIndex)) || (season === SEASONS.Fall && AUTUMN_FRUIT.includes(templateIndex)) ? SEASON_MULT : 1);

export const utcDayOfMs = (ms) => Math.floor(ms / 86_400_000);
export const dayDate = (day) => dateFromClassicMinutes(Math.floor(skyClassicMinutes(day * 86_400_000)));
export const daySeason = (day) => seasonValue(dayDate(day));
export const dayMonth = (day) => dayDate(day).month;

export const pixelOk = (x, y) => Number.isSafeInteger(x) && Number.isSafeInteger(y)
  && onBayOrEther(x, y);
export const regionOk = (r) => Number.isSafeInteger(r) && r >= 0 && r < REGION_NAMES.length;
export const nodeKey = ({ kind, x, y, day, slot }) => `${kind}:${x}:${y}:${day}:${slot}`;
export const dveinKey = ({ dungeon, day, slot }) => `dvein:${dungeon}:${day}:${slot}`;
export const bodyKey = ({ day, id }) => `body:${day}:${id}`;
export const BODY_ID_RE = /^[0-9a-f]{12}$/;
const NODE_KEY_RE = /^(tree|herb|vein|boulder):(-?\d{1,4}):(-?\d{1,4}):(\d{1,6}):(\d{1,2})$/;
const DVEIN_KEY_RE = /^dvein:(\d{1,7}):(\d{1,6}):(\d{1,2})$/;
const CVEIN_KEY_RE = /^cvein:(\d{1,6}):(\d{1,5}):(\d{1,2})$/;
const BODY_KEY_RE = /^body:(\d{1,6}):([0-9a-f]{12})$/;
export const haulKey = ({ x, y, day, id }) => `haul:${x}:${y}:${day}:${id}`;
const HAUL_KEY_RE = /^haul:(-?\d{1,4}):(-?\d{1,4}):(\d{1,6}):([0-9a-f]{12})$/;
export const DUNGEON_ID_MAX = 0xfffff;
export const dungeonOk = (id) => Number.isSafeInteger(id) && id >= 0 && id <= DUNGEON_ID_MAX;
// A node id is read back only in its one spelling, because the service keys a day's harvests by the string.
export function parseNodeKey(s) {
  if (typeof s !== 'string') return null;
  const b = BODY_KEY_RE.exec(s);
  if (b) return bodyKey({ day: Number(b[1]), id: b[2] }) === s ? { kind: 'body', day: Number(b[1]), id: b[2] } : null;
  const h = HAUL_KEY_RE.exec(s);
  if (h) {
    const [x, y, day] = [Number(h[1]), Number(h[2]), Number(h[3])];
    return pixelOk(x, y) && haulKey({ x, y, day, id: h[4] }) === s ? { kind: 'haul', x, y, day, id: h[4] } : null;
  }
  const rn = RAIN_KEY_RE.exec(s);
  if (rn) {
    const [x, y, day] = [Number(rn[1]), Number(rn[2]), Number(rn[3])];
    return pixelOk(x, y) && rainKey({ x, y, day, id: rn[4] }) === s ? { kind: 'rain', x, y, day, id: rn[4] } : null;
  }
  const cv = CVEIN_KEY_RE.exec(s);
  if (cv) {
    const [mine, reset, slot] = [Number(cv[1]), Number(cv[2]), Number(cv[3])];
    return reset <= MINE_RESET_MAX && cveinKey({ mine, reset, slot }) === s ? { kind: 'cvein', mine, reset, slot } : null;
  }
  const d = DVEIN_KEY_RE.exec(s);
  if (d) {
    const [dungeon, day, slot] = [Number(d[1]), Number(d[2]), Number(d[3])];
    return dungeonOk(dungeon) && dveinKey({ dungeon, day, slot }) === s ? { kind: 'dvein', dungeon, day, slot } : null;
  }
  const m = NODE_KEY_RE.exec(s);
  if (!m) return null;
  const [x, y, day, slot] = [Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5])];
  return pixelOk(x, y) && nodeKey({ kind: m[1], x, y, day, slot }) === s ? { kind: m[1], x, y, day, slot } : null;
}
export const nodeRoll = (kind, x, y, day, slot, k) => gateHash(NODE_SALT, x, y, day, NODE_KINDS[kind] ?? 0, slot, k);
const unit = (kind, x, y, day, slot, k) => nodeRoll(kind, x, y, day, slot, k) / 4294967296;

export function drawTier(u, tiers) {
  const w = NODE_TIER_WEIGHTS.slice(0, tiers);
  const total = w.reduce((a, b) => a + b, 0);
  let at = u * total;
  for (let t = 0; t < w.length; t++) { if (at < w[t]) return t + 1; at -= w[t]; }
  return w.length;
}

export const HERB_RING = Object.freeze([0.012, 0.022]);
function herbPoint(x, y, day, slot, slots) {
  const { group, at, size } = veinGroupOf(slot, slots);
  const pad = 0.04 + HERB_RING[1];
  const cu = pad + (1 - 2 * pad) * unit('herb', x, y, day, 100 + group, 1);
  const cv = pad + (1 - 2 * pad) * unit('herb', x, y, day, 100 + group, 2);
  const turn = unit('herb', x, y, day, 100 + group, 3);
  const a = 2 * Math.PI * (turn + at / size) + (unit('herb', x, y, day, slot, 6) - 0.5) * (Math.PI / size);
  const r = HERB_RING[0] + (HERB_RING[1] - HERB_RING[0]) * unit('herb', x, y, day, slot, 7);
  return { u: cu + Math.cos(a) * r, v: cv + Math.sin(a) * r };
}
/** @param {{ x: number, y: number, day: number, slot: number, climate: number, confirmed?: boolean, seasonalEye?: boolean }} p */
export function herbPatch({ x, y, day, slot, climate, confirmed = false, seasonalEye = false }) {
  const table = HERB_TABLES[climate];
  if (!table) return null;
  const season = daySeason(day);
  const { u, v } = herbPoint(x, y, day, slot, nodeCount(climate, 'herb'));
  const tier = drawTier(unit('herb', x, y, day, slot, 3), confirmed ? HERB_TIERS : 2);
  const list = table[tier - 1];
  const first = list[Math.floor(unit('herb', x, y, day, slot, 4) * list.length)];
  if (herbInSeason(first, season)) return { slot, u, v, tier, herb: first, offSeason: false };
  if (seasonalEye) return { slot, u, v, tier, herb: first, offSeason: true };
  for (let t = tier; t >= 1; t--) {
    const grow = table[t - 1].filter((h) => herbInSeason(h, season));
    if (grow.length) return { slot, u, v, tier: t, herb: grow[Math.floor(unit('herb', x, y, day, slot, 5) * grow.length)], offSeason: false };
  }
  return null;
}
export function herbPatches({ x, y, day, climate, confirmed = false, seasonalEye = false }) {
  const n = nodeCount(climate, 'herb');
  const out = [];
  for (let slot = 0; slot < n; slot++) {
    const p = herbPatch({ x, y, day, slot, climate, confirmed, seasonalEye });
    if (p) out.push(p);
  }
  return out;
}

export const VEIN_TABLES = Object.freeze({
  [CLIMATES.Woodlands]: row('metal:iron', 'metal:copper', 'metal:tin', 'metal:lodestone'),
  [CLIMATES.MountainWoods]: row('metal:iron', 'metal:copper', 'metal:silver', 'metal:lead'),
  [CLIMATES.Mountain]: row('metal:iron', 'metal:silver', 'metal:gold', 'metal:platinum', 'ore:mithril'),
  [CLIMATES.HauntedWoodlands]: row('metal:iron', 'metal:lead', 'metal:mercury'),
  [CLIMATES.Swamp]: row('metal:iron', 'metal:mercury', 'metal:sulphur'),
  [CLIMATES.Rainforest]: row('metal:iron', 'metal:copper', 'metal:gold'),
  [CLIMATES.Subtropical]: row('metal:iron', 'metal:copper', 'metal:tin', 'metal:sulphur'),
  [CLIMATES.Desert]: row('metal:iron', 'metal:lead', 'metal:sulphur', 'metal:gold', 'ore:ebony'),
  [CLIMATES.Desert2]: row('metal:iron', 'metal:lead', 'metal:sulphur', 'metal:gold', 'ore:ebony'),
});
export const DUNGEON_VEINS = row('metal:silver', 'metal:gold', 'ore:dwarven', 'metal:platinum', 'ore:adamantium');
export const DEEP_MOONSTONE_CLIMATES = Object.freeze([CLIMATES.Woodlands, CLIMATES.HauntedWoodlands]);
export const dungeonVeinTable = (climate) => (DEEP_MOONSTONE_CLIMATES.includes(climate) ? [...DUNGEON_VEINS, 'ore:moonstone'] : [...DUNGEON_VEINS]);
export const deepClimateOres = (climate) => dungeonVeinTable(climate).filter((k) => !DUNGEON_VEINS.includes(k));
export const UNCONFIRMED_VEIN_TIER = 3;
export const DUNGEON_VEINS_MAX = 4;
export function regionSignature(region) {
  const k = kingdomOf(region);
  if (k === 'daggerfall') return { ore: 'ore:moonstone', slots: 2 };
  if (k === 'wayrest') return { ore: 'ore:mithril', slots: 1 };
  if (k === 'sentinel') return { ore: 'ore:ebony', slots: 1 };
  if (region === FREE_LANDS.orsinium || region === FREE_LANDS.wrothgarian) return { ore: 'ore:orichalcum', slots: 1 };
  if (region === FREE_LANDS.balfiera) return { ore: 'ore:adamantium', slots: 1 };
  return null;
}
const tierOfKey = (key) => minedMaterial(key)?.tier ?? 0;
/** @param {readonly string[]} table */
export function drawFromTable(table, u, v, cap = 7) {
  const tiers = [...new Set(table.map(tierOfKey))].filter((t) => t >= 1 && t <= cap).sort((a, b) => a - b);
  if (!tiers.length) return null;
  const w = tiers.map((t) => NODE_TIER_WEIGHTS[t - 1] ?? NODE_TIER_WEIGHTS[NODE_TIER_WEIGHTS.length - 1]);
  let at = u * w.reduce((a, b) => a + b, 0);
  let tier = tiers[tiers.length - 1];
  for (let i = 0; i < tiers.length; i++) { if (at < w[i]) { tier = tiers[i]; break; } at -= w[i]; }
  const of = table.filter((k) => tierOfKey(k) === tier);
  return { tier, material: of[Math.min(of.length - 1, Math.floor(v * of.length))] };
}
export function veinSlots({ climate, region = null, confirmed = false }) {
  if (!VEIN_TABLES[climate]) return 0;
  const sig = confirmed && region !== null ? regionSignature(region) : null;
  return nodeCount(climate, 'vein') + (sig?.slots ?? 0);
}
export const VEIN_GROUP_MAX = 4;
export const VEIN_RING = Object.freeze([0.01, 0.018]);
export function veinGroupOf(slot, slots) {
  const groups = Math.max(1, Math.ceil(slots / VEIN_GROUP_MAX));
  const group = Math.min(groups - 1, Math.floor((slot * groups) / slots));
  const first = Math.ceil((group * slots) / groups), next = Math.ceil(((group + 1) * slots) / groups);
  return { group, at: slot - first, size: Math.max(1, next - first) };
}
function veinPoint(x, y, day, slot, slots) {
  const { group, at, size } = veinGroupOf(slot, slots);
  const pad = 0.04 + VEIN_RING[1];
  const cu = pad + (1 - 2 * pad) * unit('vein', x, y, day, 100 + group, 1);
  const cv = pad + (1 - 2 * pad) * unit('vein', x, y, day, 100 + group, 2);
  const turn = unit('vein', x, y, day, 100 + group, 3);
  const a = 2 * Math.PI * (turn + at / size) + (unit('vein', x, y, day, slot, 5) - 0.5) * (Math.PI / size);
  const r = VEIN_RING[0] + (VEIN_RING[1] - VEIN_RING[0]) * unit('vein', x, y, day, slot, 6);
  return { u: cu + Math.cos(a) * r, v: cv + Math.sin(a) * r };
}
/** @param {{ x: number, y: number, day: number, slot: number, climate: number, region?: number|null, confirmed?: boolean, surveyed?: boolean }} p */
export function vein({ x, y, day, slot, climate, region = null, confirmed = false, surveyed = false }) {
  const table = VEIN_TABLES[climate];
  const slots = veinSlots({ climate, region, confirmed });
  if (!table || !Number.isSafeInteger(slot) || slot < 0 || slot >= slots) return null;
  const { u, v } = veinPoint(x, y, day, slot, slots);
  if (slot >= nodeCount(climate, 'vein')) {
    const sig = /** @type {{ ore: string, slots: number }} */ (regionSignature(/** @type {number} */ (region)));
    return { slot, u, v, tier: tierOfKey(sig.ore), material: sig.ore, signature: true };
  }
  const d = drawFromTable(table, unit('vein', x, y, day, slot, 3), unit('vein', x, y, day, slot, 4), confirmed || surveyed ? 7 : UNCONFIRMED_VEIN_TIER);
  return d ? { slot, u, v, tier: d.tier, material: d.material, signature: false } : null;
}
export function veins(p) {
  const out = [];
  for (let slot = 0; slot < veinSlots(p); slot++) { const n = vein({ ...p, slot }); if (n) out.push(n); }
  return out;
}
export function boulder({ x, y, day, slot, climate }) {
  if (slot >= nodeCount(climate, 'boulder')) return null;
  return { slot, u: 0.04 + 0.92 * unit('boulder', x, y, day, slot, 1), v: 0.04 + 0.92 * unit('boulder', x, y, day, slot, 2), tier: 1, material: 'stone:rough' };
}
export function boulders(p) {
  const out = [];
  for (let slot = 0; slot < nodeCount(p.climate, 'boulder'); slot++) { const n = boulder({ ...p, slot }); if (n) out.push(n); }
  return out;
}
export const dungeonVeinCount = (dungeon, day) => 1 + (nodeRoll('dvein', dungeon, 0, day, 0, 0) % DUNGEON_VEINS_MAX);
/** @param {{ dungeon: number, day: number, slot: number, climate: number, confirmed?: boolean }} p */
export function dungeonVein({ dungeon, day, slot, climate, confirmed = false }) {
  if (!dungeonOk(dungeon) || slot >= dungeonVeinCount(dungeon, day)) return null;
  const table = confirmed ? dungeonVeinTable(climate) : DUNGEON_VEINS;
  const d = drawFromTable(table, unit('dvein', dungeon, 0, day, slot, 3), unit('dvein', dungeon, 0, day, slot, 4));
  if (!d) return null;
  return { slot, tier: d.tier, material: d.material, marker: unit('dvein', dungeon, 0, day, slot, 1), bearing: 2 * Math.PI * unit('dvein', dungeon, 0, day, slot, 2) };
}
export function dungeonVeins(p) {
  const out = [];
  for (let slot = 0; slot < dungeonVeinCount(p.dungeon, p.day); slot++) { const n = dungeonVein({ ...p, slot }); if (n) out.push(n); }
  return out;
}

export const WOOD_TABLES = Object.freeze({
  [CLIMATES.Woodlands]: row('log:oak', 'log:cherry'),
  [CLIMATES.MountainWoods]: row('log:pine', 'log:oak'),
  [CLIMATES.Mountain]: row('log:pine'),
  [CLIMATES.HauntedWoodlands]: row('log:oak', 'log:cherry'),
  [CLIMATES.Swamp]: row('log:oak'),
  [CLIMATES.Rainforest]: row('log:teak', 'log:mahogany'),
  [CLIMATES.Subtropical]: row('log:cherry', 'log:teak'),
});
export const RARE_WOODS = Object.freeze({ [CLIMATES.Rainforest]: 'log:ironwood', [CLIMATES.HauntedWoodlands]: 'log:ghostwood' });
export const RARE_WOOD_CHANCE = 1 / 20;
export const PINE_WOOD = 'log:pine';
export const PINE_SHARE = NODE_TIER_WEIGHTS[0] / 100;
const needsPine = (table) => !!table && !table.some((k) => tierOfKey(k) === 1);
export const JUNGLE_TREE_SLOTS = 48;
export function treeSlots({ x, y, climate }) {
  if (!WOOD_TABLES[climate]) return 0;
  return banthaAreaHas(x, y) ? JUNGLE_TREE_SLOTS : nodeCount(climate, 'tree');
}
/** @param {{ x: number, y: number, day: number, slot: number, climate: number, confirmed?: boolean }} p */
export function tree({ x, y, day, slot, climate, confirmed = false }) {
  const table = WOOD_TABLES[climate];
  if (!table || !Number.isSafeInteger(slot) || slot < 0 || slot >= treeSlots({ x, y, climate })) return null;
  const u = 0.04 + 0.92 * unit('tree', x, y, day, slot, 1);
  const v = 0.04 + 0.92 * unit('tree', x, y, day, slot, 2);
  const rare = RARE_WOODS[climate];
  if (confirmed && rare && unit('tree', x, y, day, slot, 5) < RARE_WOOD_CHANCE) return { slot, u, v, tier: tierOfKey(rare), material: rare, rare: true };
  if (needsPine(table) && unit('tree', x, y, day, slot, 6) < PINE_SHARE) return { slot, u, v, tier: 1, material: PINE_WOOD, rare: false };
  const d = drawFromTable(table, unit('tree', x, y, day, slot, 3), unit('tree', x, y, day, slot, 4), confirmed ? 7 : 2);
  if (d) return { slot, u, v, tier: d.tier, material: d.material, rare: false };
  return banthaAreaHas(x, y) ? { slot, u, v, tier: 1, material: PINE_WOOD, rare: false } : null;
}
export function trees(p) {
  const out = [];
  for (let slot = 0; slot < treeSlots(p); slot++) { const n = tree({ ...p, slot }); if (n) out.push(n); }
  return out;
}
export const TREE_YIELD = Object.freeze([2, 4]);
export function treeYield({ roll, march = false, tideMult = 1 }, chance) {
  let y = roll;
  if (march) y *= MARCH_MULT;
  y *= tideMult;
  return Math.max(1, wholeYield(y, chance));
}
/** @returns {{ resin: string|null, heartwood: string|null }} */
export function treeFinds({ cuts, confirmed, forester = false, charcoalBurner = false }, dice) {
  const resin = dice() < RESIN_CHANCE * (charcoalBurner ? CHARCOAL_BURNER_RESIN : 1) ? RESIN.key : null;
  let heartwood = null;
  if (confirmed) {
    const chance = HEARTWOOD_CHANCE * (forester ? FORESTER_MULT : 1);
    for (let i = 0; i < cuts; i++) if (dice() < chance) { heartwood = HEARTWOOD.key; break; }
  }
  return { resin, heartwood };
}

export const VEIN_GEMS = Object.freeze({
  [CLIMATES.Woodlands]: row('gem:amber'), [CLIMATES.Rainforest]: row('gem:jade'),
  [CLIMATES.Desert]: row('gem:turquoise'), [CLIMATES.Desert2]: row('gem:turquoise'),
  [CLIMATES.Swamp]: row('gem:malachite'), [CLIMATES.Mountain]: row('gem:ruby', 'gem:sapphire', 'gem:emerald'),
});
export const DUNGEON_GEM = 'gem:diamond';
export function gemOf({ kind, climate }, u) {
  if (kind === 'dvein') return DUNGEON_GEM;
  if (kind !== 'vein') return null;
  const list = VEIN_GEMS[climate];
  return list ? list[Math.min(list.length - 1, Math.floor(u * list.length))] : null;
}
/**
 * @param {{ kind: string, climate: number, glints: number, confirmed: boolean, prospector?: boolean }} p
 * @param {() => number} dice
 */
export function veinGem({ kind, climate, glints, confirmed, prospector = false }, dice) {
  if (!confirmed && kind !== 'dvein') return null;
  const chance = GEM_CHANCE * (prospector ? PROSPECTOR_GEM : 1);
  for (let i = 0; i < glints; i++) if (dice() < chance) return gemOf({ kind, climate }, dice());
  return null;
}

export const HERB_YIELD = Object.freeze([1, 3]);
export const FOOD_YIELD = Object.freeze({ A: Object.freeze([1, 1]), B: Object.freeze([1, 2]), C: Object.freeze([1, 3]), D: Object.freeze([1, 2]), E: Object.freeze([1, 3]) });
export { MARCH_REGIONS, isMarch };
export const MARCH_MULT = 1.25;
export function wholeYield(y, chance) {
  const whole = Math.floor(y + 1e-9);
  return whole + (chance < y - whole - 1e-9 ? 1 : 0);
}
export const hideYield = ({ clean = false }, chance) => Math.max(1, wholeYield(HIDE_YIELD * (clean ? ACT_YIELD_MAX : 1), chance));
/**
 * @param {{ hide: { part: string|null, meat: string|null }, torn?: boolean, butcher?: boolean }} o
 * @returns {{ part: string|null, meat: string|null, meatQty: number }}
 */
export function bodyFinds({ hide, torn = false, butcher = false }, dice) {
  const part = hide.part && !torn && dice() < PART_CHANCE ? hide.part : null;
  return { part, meat: hide.meat, meatQty: hide.meat ? (butcher ? BUTCHERY.butcher : BUTCHERY.meat) : 0 };
}
export function haulYield({ roll, clean = false, march = false, school = false, netter = false, slaughterfish = false, tideMult = 1 }, chance) {
  let y = roll * (clean ? ACT_YIELD_MAX : 1);
  if (march) y *= MARCH_MULT;
  y *= tideMult;
  if (school) y += netter ? SCHOOL_FISH.netter : SCHOOL_FISH.plain;
  if (slaughterfish) y += 1;
  return Math.max(1, wholeYield(y, chance));
}
export const SEA_REGION = 31;
export const haulAtSea = (climate, region) => climate === CLIMATES.Ocean || region === SEA_REGION;
/** @returns {{ pearl: string|null, scales: string|null, trophy: boolean }} */
export function haulFinds({ sea = false, confirmed = false, pearlDiver = false, deepSea = false }, dice) {
  const open = sea && confirmed;
  const pearl = open && dice() < FISH_CHANCE.pearl * (pearlDiver ? FISH_CHANCE.pearlDiver : 1) * (deepSea ? FISH_CHANCE.deepSea : 1);
  const slaughterfish = open && dice() < FISH_CHANCE.slaughterfish * (deepSea ? FISH_CHANCE.deepSea : 1);
  const trophy = dice() < FISH_CHANCE.trophy;
  return { pearl: pearl ? PEARL.key : null, scales: slaughterfish ? SLAUGHTERFISH_SCALES : null, trophy };
}
export const SCHOOLS_PER_PIXEL = 2;
export const SCHOOL_SPOTS = 24;
export const SCHOOL_R = 10;
const SCHOOL_KIND = 6;
export function schoolSpots(x, y, day, k) {
  const out = [];
  for (let j = 0; j < SCHOOL_SPOTS; j++) {
    out.push({ u: gateHash(NODE_SALT, x, y, day, SCHOOL_KIND, k, 2 * j) / 4294967296, v: gateHash(NODE_SALT, x, y, day, SCHOOL_KIND, k, 2 * j + 1) / 4294967296 });
  }
  return out;
}
export function herbYield({ roll, common = false, gardener = false, seasonMult = 1, offSeason = false, bruised = false, march = false, tideMult = 1 }, chance) {
  let y = roll + (common && gardener ? 1 : 0);
  y *= seasonMult;
  if (offSeason) y *= OFF_SEASON_MULT;
  if (bruised) y = Math.max(1, y - 1);
  if (march) y *= MARCH_MULT;
  y *= tideMult;
  return Math.max(1, wholeYield(y, chance));
}
export function foodYield({ roll, step = 1, march = false, tideMult = 1 }, chance) {
  let y = roll * step;
  if (march) y *= MARCH_MULT;
  y *= tideMult;
  return Math.max(1, wholeYield(y, chance));
}
export const VEIN_YIELD = Object.freeze([2, 3]);
export const BOULDER_YIELD = Object.freeze([3, 5]);
export function veinYield({ roll, deep = false, deepDelver = false, march = false, tideMult = 1 }, chance) {
  let y = roll;
  if (deep && deepDelver) y *= DEEP_DELVER_MULT;
  if (march) y *= MARCH_MULT;
  y *= tideMult;
  return Math.max(1, wholeYield(y, chance));
}
export function boulderYield({ roll, march = false, cut = false, tideMult = 1 }, chance) {
  let y = roll;
  if (march) y *= MARCH_MULT;
  y *= tideMult;
  if (cut) return { material: 'stone:cut', qty: Math.max(1, wholeYield(y / CUT_RATIO, chance)) };
  return { material: 'stone:rough', qty: Math.max(1, wholeYield(y, chance)) };
}

export function basketFood(climate, day, u) {
  const block = basketBlock(climate, dayMonth(day));
  const b = BASKET_BLOCKS[block];
  const code = b.foods[Math.min(b.foods.length - 1, Math.floor(u * b.foods.length))];
  return { block, material: foodKey(code, b.fruit) };
}

export const groundWitnessed = () => contentOn('witnessedGround');
export const WITNESS = Object.freeze(groundWitnessed()
  ? { ageS: 7 * 86_400, confirm: 3, dispute: 2 }
  : { ageS: 86_400, confirm: 1, dispute: 2 });
export const pixelKey = (x, y) => `${x},${y}`;
export const pixelReport = (climate, region) => `${climate},${region}`;
export function parseReport(s) {
  const m = typeof s === 'string' ? /^(\d{3}),(\d{1,2})$/.exec(s) : null;
  return m ? { climate: Number(m[1]), region: Number(m[2]) } : null;
}
/**
 * @param {Array<{ account: string, report: string, at: number }>} rows
 * @param {(report: string) => object|null} [parse]
 * @returns {{ state: 'none'|'unconfirmed'|'confirmed'|'disputed', climate?: number|null, region?: number|null, x?: number, y?: number }}
 */
export function witnessedFact(rows, parse = parseReport) {
  const sorted = [...(rows ?? [])].filter((r) => parse(r?.report)).sort((a, b) => (a.at - b.at) || (a.account < b.account ? -1 : a.account > b.account ? 1 : 0));
  if (!sorted.length) return { state: 'none', climate: null, region: null };
  const byReport = new Map();
  const after = new Map();
  let confirmed = null, disputed = false;
  for (const r of sorted) {
    if (!confirmed) {
      const seen = byReport.get(r.report) ?? new Set();
      seen.add(r.account);
      byReport.set(r.report, seen);
      if (seen.size >= WITNESS.confirm) confirmed = r.report;
    } else if (r.report !== confirmed) {
      const seen = after.get(r.report) ?? new Set();
      seen.add(r.account);
      after.set(r.report, seen);
      if (seen.size >= WITNESS.dispute) disputed = true;
    }
  }
  if (confirmed) return { state: disputed ? 'disputed' : 'confirmed', ...parse(confirmed) };
  let best = null, bestN = 0;
  for (const [report, seen] of byReport) if (seen.size > bestN) { best = report; bestN = seen.size; }
  return { state: 'unconfirmed', ...parse(best) };
}
export const climateOk = (c) => Number.isSafeInteger(c) && Object.hasOwn(HERB_TABLES, c);
export const factConfirmed = (fact) => fact?.state === 'confirmed' || fact?.state === 'disputed';
export const groundConfirmed = (fact) => factConfirmed(fact) || !groundWitnessed();

/**
 * @param {number} region
 * @param {Array<{ climate: number, confirmed: boolean }>} pixels
 * @param {number} season
 */
export function regionWritTable(region, pixels, season) {
  const keys = new Set();
  const sig = regionSignature(region);
  for (const p of pixels ?? []) {
    const table = HERB_TABLES[p?.climate];
    if (!table) continue;
    const upTo = p.confirmed ? HERB_TIERS : 2;
    for (let t = 0; t < upTo; t++) {
      for (const h of table[t]) if (herbInSeason(h, season)) { const k = herbKey(h, region); if (k) keys.add(k); }
    }
    for (const k of VEIN_TABLES[p.climate] ?? []) if (tierOfKey(k) <= (p.confirmed ? 7 : UNCONFIRMED_VEIN_TIER)) keys.add(k);
    if (sig && p.confirmed) keys.add(sig.ore);
    if (nodeCount(p.climate, 'boulder') > 0) keys.add('stone:rough');
    if (nodeCount(p.climate, 'tree') > 0) {
      for (const k of WOOD_TABLES[p.climate] ?? []) if (tierOfKey(k) <= (p.confirmed ? 7 : 2)) keys.add(k);
      if (p.confirmed && RARE_WOODS[p.climate]) keys.add(RARE_WOODS[p.climate]);
      if (needsPine(WOOD_TABLES[p.climate])) keys.add(PINE_WOOD);
    }
  }
  return [...keys].sort().map((key) => { const m = material(key); return { material: key, tier: m.tier, value: m.value }; });
}
const writUnit = (day, region, slot, k) => gateHash(WRIT_SALT, day, region, slot, k) / 4294967296;
export function courtWrits(day, region, count, table, draw = (/** @type {number} */ slot, /** @type {number} */ k) => writUnit(day, region, slot, k)) {
  if (!table?.length) return [];
  const tiers = [...new Set(table.map((m) => m.tier))].sort((a, b) => a - b);
  const high = tiers.filter((t) => t >= 5);
  const low = tiers.filter((t) => t <= 4);
  const out = [];
  for (let slot = 0; slot < count; slot++) {
    let tier;
    if (slot === 0 || !low.length) tier = high.length ? high[high.length - 1] : tiers[tiers.length - 1];
    else {
      const w = low.map((t) => WRIT_TIER_WEIGHTS[t - 1]);
      let at = draw(slot, 1) * w.reduce((a, b) => a + b, 0);
      tier = low[low.length - 1];
      for (let i = 0; i < low.length; i++) { if (at < w[i]) { tier = low[i]; break; } at -= w[i]; }
    }
    const of = table.filter((m) => m.tier === tier);
    const m = of[Math.floor(draw(slot, 2) * of.length)];
    const [lo, hi] = WRIT_UNITS[tier];
    const steps = (hi - lo) / 10 + 1;
    const units = lo + 10 * Math.floor(draw(slot, 3) * steps);
    out.push({ slot, material: m.material, tier, units, pay: writPay(units, m.value), renown: writRenown(tier, units) });
  }
  return out;
}
