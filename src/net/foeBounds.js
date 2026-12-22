// @ts-check
import { registry } from '../bestiary/registry.js';
import { KIT_ID_MIN, KIT_ID_MAX, LEGACY_IDS } from '../bestiary/bestiaryLaw.js';
import { WERERAT, WERERAT_LEVEL, WERERAT_MAX_HEALTH } from '../characters/wererat.js';
import { cromwarkProfile, cromwarkHealth } from '../world/wild/cromwarkRoster.js';
import { progressionScaling, foeShare, wildernessShare, placeVeteran, wildernessThreat, DUNGEON_SHARE } from '../characters/skillSoftcap.js';
import { FOES } from '../combat/balance/foes.js';
import { ED_FOE_HEALTH_MULT } from './eliteDungeonLaw.js';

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
  // R4.3 (13 C5, fix plan R4.3): `hero` stood for the dormant hero threat (heroThreat.js, never applied at spawn) and
  // is replaced by the enemy curve a monster now grows on past its row's level (balance/foes.js foeCurve): health
  // x(1 + health x levels grown) up to the level cap. A leaf read, so the relay and the client agree by construction.
  curve: Object.freeze({ health: FOES.CURVE.health, levelMost: FOES.CURVE.levelMost }),
  // Enemy Expansion's class ids (384-398) take the classic class bound (their careers stay under HP_MAX a level).
  dexClass: Object.freeze([384, 398]),
});

/** The most a monster of row level `level` grows in health on the enemy curve (at the level cap). @param {number} level */
export const foeCurveHealthMost = (level) => 1 + FOE_BOUND.curve.health * Math.max(0, FOE_BOUND.curve.levelMost - (Number.isFinite(level) ? level : 0));

export const FOE_BOUND_ROWS = Object.freeze(new Map([
  [0, [35, 1, 1]], [1, [20, 2, 2]], [2, [40, 3, 3]], [3, [26, 3, 3, 2]], [4, [110, 4, 4]], [5, [80, 4, 4]],
  [6, [50, 4, 4, 2]], [7, [70, 6, 6]], [8, [65, 5, 5]], [9, [66, 9, 9, 8]], [10, [50, 6, 6]], [11, [50, 7, 7]],
  [12, [100, 9, 9]], [13, [85, 8, 8]], [14, [120, 11, 11, 8]], [15, [66, 9, 9]], [16, [200, 10, 10]], [17, [125, 10, 10, 5]],
  [18, [66, 11, 11]], [19, [190, 15, 15]], [20, [74, 12, 12, 4]], [21, [110, 15, 15]], [22, [100, 14, 14]],
  [23, [90, 15, 15]], [24, [150, 19, 19]], [25, [160, 17, 17]], [26, [138, 17, 17]], [27, [146, 18, 18]],
  [28, [154, 19, 19]], [29, [146, 19, 19]], [30, [200, 20, 20]], [31, [285, 21, 21]], [32, [200, 20, 20]],
  [33, [210, 21, 21]], [34, [146, 18, 18]], [35, [130, 21, 16, 13]], [36, [155, 21, 16, 14]], [37, [300, 16, 16, 12]],
  [38, [130, 21, 21, 13]], [40, [250, 21, 16]], [41, [90, 16, 16, 10]], [42, [74, 16, 16, 13]],
  // Enemy Expansion monsters (256-290): the most health and the highest and lowest level of the DEX and MUDEX rows
  // (dexRead, both profiles; tools/combatAudit/netProbe.mjs checks them against the live rows). Lysandus (275) is a
  // quest foe only, bounded all the same.
  [256, [20, 2, 2]], [257, [74, 12, 12]], [258, [40, 4, 4]], [259, [70, 8, 8]], [260, [14, 1, 1]], [261, [90, 16, 16]],
  [262, [30, 5, 5]], [263, [60, 10, 10]], [264, [90, 15, 15]], [265, [66, 6, 6]], [266, [18, 3, 3]], [267, [18, 3, 3]],
  [268, [50, 6, 6]], [269, [150, 15, 15]], [270, [80, 10, 10]], [271, [50, 7, 7]], [272, [100, 11, 11]],
  [273, [150, 19, 19]], [274, [50, 7, 7]], [275, [200, 26, 26]], [276, [200, 22, 22]], [277, [50, 5, 5]],
  [278, [80, 6, 6]], [279, [66, 9, 9]], [280, [70, 8, 8]], [281, [24, 2, 2]], [282, [100, 13, 13]], [283, [66, 9, 9]],
  [284, [66, 9, 9]], [285, [60, 6, 6]], [286, [66, 8, 8]], [287, [74, 13, 13]], [288, [25, 5, 5]], [289, [40, 5, 5]],
  [290, [80, 10, 10]],
  [WERERAT, [WERERAT_MAX_HEALTH, WERERAT_LEVEL, WERERAT_LEVEL]],
  // The bestiary kit's enemies (bestiary/registry.js), from each file's body: its most health, highest and lowest level.
  .../** @type {Array<[number, number[]]>} */ (registry.all().map((f) => [f.id, [f.body.health[1], f.body.level[1], f.body.level[0]]])),
]));

const isClass = (t) => (t >= 128 && t <= 146) || (t >= FOE_BOUND.dexClass[0] && t <= FOE_BOUND.dexClass[1]);
const stage = (v, m) => Math.max(1, Math.round(v * m));
// A class enemy's health has no curve (it takes the encounter level already); a monster's grows from its lowest row
// level in any profile: a row's fourth entry where an Enemy Expansion edit puts it under the third (Spider level 2).
const curveHealth = (t) => { const r = FOE_BOUND_ROWS.get(t); return isClass(t) ? 1 : foeCurveHealthMost(r?.[3] ?? r?.[2] ?? 0); };
const worstProgression = (t, dShare, place) => progressionScaling({ veteran: 1, edge: Number.MAX_SAFE_INTEGER }, dShare, foeShare(FOE_BOUND_ROWS.get(t)?.[2], isClass(t)), place, { health: curveHealth(t), damage: 1 })?.healthMult ?? curveHealth(t);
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

// A Cromwark champion keeps its mark's health on its profile's (ENM-09); an elite takes no champion.
const cromwarkStreetBound = (r) => { const v = cromwarkHealth(r.t, r.z === 1); return r.z !== 1 && Number.isInteger(r.cp) ? stage(v, FOE_BOUND.champion * (FOE_BOUND.championTraits[r.cp] ?? 1)) : v; };
// Indoors a Cromwark creature takes its roster health (standCromwark, after any elite mark) and then the elite
// dungeon's multiplier (edFoeStood). A dungeon record carries no elite mark, so the bound is the elite's.
const cromwarkDungeonBound = (t) => stage(cromwarkHealth(t, true), ED_FOE_HEALTH_MULT);

/**
 * @param {any} r
 * @param {{ lane?: 'street'|'dungeon'|'any', wild?: boolean, camp?: boolean }} [o]
 * @returns {number|null}
 */
export function foeHealthBound(r, { lane = 'street', wild = true, camp = true } = {}) {
  if (!r || !Number.isInteger(r.t)) return null;
  if (cromwarkProfile(r.t)) {
    if (lane === 'dungeon') return cromwarkDungeonBound(r.t);
    if (lane === 'any') return Math.max(cromwarkStreetBound(r), cromwarkDungeonBound(r.t));
    return cromwarkStreetBound(r);
  }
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
  // A kit id with no file, or a file switched off (mods/contentOff.js), is no enemy at all.
  if (((r.t >= KIT_ID_MIN && r.t <= KIT_ID_MAX) || LEGACY_IDS.includes(r.t)) && !registry.on(registry.byId(r.t))) return { t: r.t, k: r.k ?? r.h ?? 0, mx: 0 };
  const level = isClass(r.t) ? r.l : FOE_BOUND_ROWS.get(r.t)?.[1];
  if (r.t === FOE_BOUND.watch && (r.z === 1 || Number.isInteger(r.cp))) return { t: r.t, k: r.k ?? r.h ?? 0, mx: 0 };
  if (Number.isInteger(r.cp) && Number.isInteger(level) && level < FOE_BOUND.championMinLevel) return { t: r.t, k: r.k ?? r.h ?? 0, mx: 0 };
  const mx = foeHealthBound(r, o);
  if (mx == null) return null;
  const k = Math.max(Number.isFinite(r.k) ? r.k : 0, Number.isFinite(r.h) ? r.h : 0);
  return k > mx ? { t: r.t, k, mx } : null;
}
