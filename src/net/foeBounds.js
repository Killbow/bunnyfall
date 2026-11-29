// @ts-check
import { MAGEBREAKER_SENTINEL, SENTINEL_LEVEL, SENTINEL_MAX_HEALTH } from '../characters/magebreakerSentinel.js';
import { WERERAT, WERERAT_LEVEL, WERERAT_MAX_HEALTH } from '../characters/wererat.js';
import { cromwarkProfile, cromwarkHealth } from '../world/wild/cromwarkRoster.js';
import { progressionScaling, foeShare, wildernessShare, placeVeteran, wildernessThreat, DUNGEON_SHARE } from '../characters/skillSoftcap.js';

// Copies of constants owned by other modules; keep each equal to its source.
// elite is ELITE_FOE_HEALTH_MULT in src/characters/eliteFoes.js.
// classHpPerLevel is HP_MAX in src/characters/customClass.js.
export const FOE_BOUND = Object.freeze({
  classBase: 10,
  classHpPerLevel: 30,
  elite: 5,
  superFoe: 4,
  champion: 2,
  championTraits: Object.freeze([1, 1.5, 1, 1, 1]),
  championMinLevel: 3,
  revenantPerRank: 0.4,
  revenantRankMax: 5,
  festerHealth: 0.1,
  wrathMax: 3,
  dread: 1.5,
  wild: 4,
  wildRingTop: 2,
  giant: 10,
  giantType: 16,
  zoneWatch: 10,
  rite: 3,
  star: 2,
  watch: 146,
  hero: Object.freeze({
    level: Object.freeze({ from: 10, to: 30, health: 1.04 }),
    renown: Object.freeze({ from: 15, to: 50, health: 1.005 }),
  }),
});

export const FOE_HERO_HEALTH_MAX = FOE_BOUND.hero.level.health ** (FOE_BOUND.hero.level.to - FOE_BOUND.hero.level.from)
  * FOE_BOUND.hero.renown.health ** (FOE_BOUND.hero.renown.to - FOE_BOUND.hero.renown.from);

export const FOE_BOUND_ROWS = Object.freeze(new Map([
  [0, [35, 1, 1]], [1, [20, 2, 2]], [2, [40, 3, 3]], [3, [26, 3, 3]], [4, [110, 4, 4]], [5, [80, 4, 4]],
  [6, [50, 4, 4]], [7, [70, 6, 6]], [8, [65, 5, 5]], [9, [66, 9, 9]], [10, [50, 6, 6]], [11, [50, 7, 7]],
  [12, [100, 9, 9]], [13, [85, 8, 8]], [14, [120, 11, 11]], [15, [66, 9, 9]], [16, [200, 10, 10]], [17, [125, 10, 10]],
  [18, [66, 11, 11]], [19, [190, 15, 15]], [20, [74, 12, 12]], [21, [110, 15, 15]], [22, [100, 14, 14]],
  [23, [90, 15, 15]], [24, [150, 19, 19]], [25, [160, 17, 17]], [26, [138, 17, 17]], [27, [146, 18, 18]],
  [28, [154, 19, 19]], [29, [146, 19, 19]], [30, [200, 20, 20]], [31, [285, 21, 21]], [32, [200, 20, 20]],
  [33, [210, 21, 21]], [34, [146, 18, 18]], [35, [130, 21, 16]], [36, [155, 21, 16]], [37, [300, 16, 16]],
  [38, [130, 21, 21]], [40, [250, 21, 16]], [41, [90, 16, 16]], [42, [74, 16, 16]],
  [WERERAT, [WERERAT_MAX_HEALTH, WERERAT_LEVEL, WERERAT_LEVEL]],
  [MAGEBREAKER_SENTINEL, [SENTINEL_MAX_HEALTH, SENTINEL_LEVEL, SENTINEL_LEVEL]],
]));

const isClass = (t) => t >= 128 && t <= 146;
const stage = (v, m) => Math.max(1, Math.round(v * m));
const worstProgression = (t, dShare, place) => progressionScaling({ veteran: 1, edge: Number.MAX_SAFE_INTEGER }, dShare, foeShare(FOE_BOUND_ROWS.get(t)?.[2], isClass(t)), place, { health: FOE_HERO_HEALTH_MAX, damage: 1 })?.healthMult ?? 1;
const revenantStages = (v) => stage(stage(stage(v, 1 + FOE_BOUND.revenantPerRank * FOE_BOUND.revenantRankMax), 1 + FOE_BOUND.festerHealth * FOE_BOUND.wrathMax), FOE_BOUND.dread);

function baseOf(r) {
  if (isClass(r.t)) return Number.isInteger(r.l) && r.l >= 0 ? FOE_BOUND.classBase + r.l * FOE_BOUND.classHpPerLevel : null;
  return FOE_BOUND_ROWS.get(r.t)?.[0] ?? null;
}

function streetBound(r, base, wild, camp) {
  let v = base;
  if (r.z === 1) v = stage(v, FOE_BOUND.elite);
  v = stage(v, worstProgression(r.t, wildernessShare(true), placeVeteran(wildernessThreat(true))));
  if (r.z !== 1 && Number.isInteger(r.cp)) v = stage(v, FOE_BOUND.champion * (FOE_BOUND.championTraits[r.cp] ?? 1));
  if (typeof r.nm === 'string' && r.nm) v = revenantStages(v);
  if (wild) v = stage(v, FOE_BOUND.wild * FOE_BOUND.wildRingTop);
  if (Number.isInteger(r.gg) && r.t === FOE_BOUND.giantType) v = stage(v, FOE_BOUND.giant);
  if (camp) v = stage(v, isClass(r.t) ? Math.max(FOE_BOUND.rite, FOE_BOUND.star) : FOE_BOUND.star);
  return r.t === FOE_BOUND.watch ? Math.max(v, wild ? stage(base, FOE_BOUND.zoneWatch) : base) : v;
}

function dungeonBound(r, base, wild) {
  const v = stage(stage(stage(base, FOE_BOUND.superFoe), FOE_BOUND.champion * Math.max(...FOE_BOUND.championTraits)), worstProgression(r.t, Math.max(...DUNGEON_SHARE), 1));
  return wild ? stage(v, FOE_BOUND.wild * FOE_BOUND.wildRingTop) : v;
}

/**
 * @param {any} r
 * @param {{ lane?: 'street'|'dungeon'|'any', wild?: boolean, camp?: boolean }} [o]
 * @returns {number|null}
 */
export function foeHealthBound(r, { lane = 'street', wild = true, camp = true } = {}) {
  if (!r || !Number.isInteger(r.t)) return null;
  if (cromwarkProfile(r.t)) return cromwarkHealth(r.t, r.z === 1);
  const base = baseOf(r);
  if (base == null) return null;
  if (lane === 'dungeon') return dungeonBound(r, base, wild);
  if (lane === 'any') return Math.max(streetBound(r, base, wild, camp), dungeonBound(r, base, wild));
  return streetBound(r, base, wild, camp);
}

/**
 * @param {any} r
 * @param {{ lane?: 'street'|'dungeon'|'any', wild?: boolean, camp?: boolean }} [o]
 * @returns {{ t: number, k: number, mx: number }|null}
 */
export function foeStatsRefusal(r, o = {}) {
  if (!r || !Number.isInteger(r.t)) return null;
  const level = isClass(r.t) ? r.l : FOE_BOUND_ROWS.get(r.t)?.[1];
  if (r.t === FOE_BOUND.watch && (r.z === 1 || Number.isInteger(r.cp))) return { t: r.t, k: r.k ?? r.h ?? 0, mx: 0 };
  if (Number.isInteger(r.cp) && Number.isInteger(level) && level < FOE_BOUND.championMinLevel) return { t: r.t, k: r.k ?? r.h ?? 0, mx: 0 };
  const mx = foeHealthBound(r, o);
  if (mx == null) return null;
  const k = Math.max(Number.isFinite(r.k) ? r.k : 0, Number.isFinite(r.h) ? r.h : 0);
  return k > mx ? { t: r.t, k, mx } : null;
}
