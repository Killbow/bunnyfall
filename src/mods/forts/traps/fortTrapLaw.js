// @ts-check
// BUNNYFALL: Forts of Daggerfall traps and gimmicks, the pure rules: which fort deals which feature, trap damage,
// noticing, disarming and rearm time. Days and rolls are passed in.
// Notes: docs/notes/forts-of-daggerfall.md.

import { fortMix, fortRng } from '../people/fortKinds.js';
import { detectChance, disarmResult, DETECT_RANGE } from '../../../systems/dungeonTraps/trapLaw.js';

export { fortMix, fortRng, detectChance, disarmResult, DETECT_RANGE };

/** The settings, one a group (fortsofdaggerfall keys). */
export const TRAP_SETTINGS = Object.freeze({ ambush: 'Traps', gimmicks: 'Gimmicks', secondWays: 'SecondWays', entrances: 'Entrances', ladders: 'Ladders' });
/** Every group off: the fort is built as before. */
export const NO_TRAPS = Object.freeze({ ambush: false, gimmicks: false, secondWays: false, entrances: false, ladders: false });

export const REARM_DAYS = 7;
export const KEG_FUSE_S = 2;
export const LADDER_REPAIR_DAYS = 3;   // FortLadders.cs LadderRepairDays

// --- FortDeck ---------------------------------------------------------------------------------------------------------
export const DECK = Object.freeze({
  MurderHoles: 'MurderHoles', Rampart: 'CollapsingRampart', Barricades: 'Barricades', Caltrops: 'Caltrops', Barrels: 'RollingBarrels',
  RottenFloor: 'RottenFloor',
});
/** The 0.19.0 features this phase ports, in FortDeck.Features order (spike pit, slaughterfish, tunnel, lever puzzle,
 *  graveyard, kennels and treasure maps are not ported here; kennels came with phase 3). */
export const DECK_FEATURES = Object.freeze([DECK.MurderHoles, DECK.Rampart, DECK.Barricades, DECK.Caltrops, DECK.Barrels, DECK.RottenFloor]);
/** FortDeck Share: each feature goes to 40% of the forts. */
export const DECK_SHARE = 0.4;

/**
 * FortDeck.Dealt: the mod sorted every fort id by Mix(feature, id) and gave the feature to the first 40%. The site list
 * here has no location ids for all 258 forts, so the same hash is read as a share instead: Mix % 1000 < 400. Each
 * feature still has many homes and a fort's mix still differs from its neighbours'.
 */
export const dealt = (/** @type {string} */ feature, /** @type {number} */ id) => fortMix(feature, id) % 1000 < DECK_SHARE * 1000;

/**
 * FortDeck.For: a fort's own features, dealt and fitting, at most `cap`, the cap filled in the fort's own order.
 * @param {number} id the fort key @param {(f: string) => boolean} fits @param {number} cap
 */
export function deckFor(id, fits, cap) {
  return DECK_FEATURES.filter((f) => dealt(f, id) && fits(f)).sort((a, b) => fortMix(`${a}#`, id) - fortMix(`${b}#`, id)).slice(0, cap);
}

/** FortAmbush.cs Raiders: an orc or brigand stronghold. */
export const raiders = (/** @type {string} */ dungeonType) => dungeonType === 'OrcStronghold' || dungeonType === 'HumanStronghold';
/** FortAtmosphere.cs Undead. */
export const undead = (/** @type {string} */ dungeonType) => dungeonType === 'Crypt' || dungeonType === 'VampireHaunt';

/**
 * FortAmbush.cs Fits: whether a dealt feature can stand in this fort.
 * @param {string} feature
 * @param {{ dungeonFort: boolean, timber: boolean, raiders: boolean, gimmickKeep: boolean, walkCells: boolean, stairRise: number, id: number }} f
 */
export function featureFits(feature, f) {
  if (!f.dungeonFort) return false;
  if (f.timber && (feature === DECK.Rampart || feature === DECK.Barrels)) return false;
  switch (feature) {
    case DECK.Rampart: return f.walkCells;
    case DECK.Barrels: return f.stairRise > 2;
    case DECK.Barricades: return f.gimmickKeep && (!f.raiders || fortMix('ContainedKeep', f.id) % 2 === 0);
    case DECK.Caltrops: case DECK.RottenFloor: return f.gimmickKeep;
    default: return true;
  }
}

// --- FortGimmicks ---------------------------------------------------------------------------------------------------
/** FortGimmicks.cs GimmickHash. */
export const gimmickHash = (/** @type {number} */ id) => Math.imul(id >>> 0, 2654435761) >>> 0;

/**
 * FortGimmicks.cs BuildGimmicks: a secret cache in two keeps of three; raider keeps draw none, one or two of darts, logs
 * and kegs, other keeps darts at one fort in two. Returns the cache and the chosen traps; `rng` continues for the spots.
 * @param {number} id @param {boolean} raider
 */
export function gimmicksFor(id, raider) {
  const h = gimmickHash(id), rng = fortRng(h & 0x7fffffff);
  const traps = ['dart', ...(raider ? ['logs', 'kegs'] : [])];
  for (let i = traps.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [traps[i], traps[j]] = [traps[j], traps[i]]; }
  const budget = Math.floor(rng() * (raider ? 3 : 2));
  return { cache: h % 3 !== 0, traps: traps.slice(0, budget), rng };
}

// --- Damage ---------------------------------------------------------------------------------------------------------
/** Damage spans: [lo, hi] plus perLevel times the player's level (see the header for each one's reason). */
export const TRAP_HURT = Object.freeze({
  murderHoles: Object.freeze({ range: [6, 11], perLevel: 0.4, radius: 2.3 }),
  caltrop: Object.freeze({ range: [2, 2], perLevel: 0, slow: 0.5, slowS: 3 }),
  barrel: Object.freeze({ range: [3, 6], perLevel: 0.2 }),
  barrelKeg: Object.freeze({ range: [8, 14], perLevel: 0.4, radius: 2.8 }),
  logs: Object.freeze({ range: [18, 26], perLevel: 0.8, radius: 2.4 }),
  kegs: Object.freeze({ range: [20, 30], perLevel: 1, radius: 3.4 }),
});

/** A hit of `kind` at `level` with a 0..1 roll: the span plus the level share, at least 1. */
export function trapHurt(/** @type {keyof typeof TRAP_HURT} */ kind, /** @type {number} */ level, /** @type {number} */ roll) {
  const s = TRAP_HURT[kind];
  const [lo, hi] = s.range;
  return Math.max(1, Math.floor(lo + Math.min(0.999, Math.max(0, roll)) * (hi - lo + 1) + s.perLevel * Math.max(0, level)));
}

// --- A fort's memory --------------------------------------------------------------------------------------------------
/**
 * A fort's saved trap records (Dungeon Systems records), kept while younger than REARM_DAYS; older ones are dropped and
 * the fort is armed again. @param {{ day: number, recs: any } | undefined} saved @param {number} today
 */
export function trapRecordsFor(saved, today) {
  if (!saved || typeof saved !== 'object' || !Number.isSafeInteger(saved.day) || !saved.recs || typeof saved.recs !== 'object') return null;
  return today - saved.day >= REARM_DAYS ? null : saved.recs;
}

/** Broken ladders still broken today (FortLadders.cs RestoreLadders): index -> day broken, younger than the repair. */
export function ladderStillBroken(/** @type {Record<string, number> | undefined} */ broken, /** @type {number} */ today) {
  const out = /** @type {Record<string, number>} */ ({});
  for (const [k, d] of Object.entries(broken ?? {})) if (Number.isSafeInteger(d) && today - d < LADDER_REPAIR_DAYS) out[k] = d;
  return out;
}

/** The Dungeon Systems records a fort opens with today: the saved ones while fresh, a ladder's only while it is still
 *  broken (its own repair clock). @param {any} saved @param {number} today */
export function openingRecords(saved, today) {
  const recs = { ...(trapRecordsFor(saved, today) ?? {}) };
  for (const k of Object.keys(recs)) if (k.startsWith('ladder-')) delete recs[k];
  for (const i of Object.keys(ladderStillBroken(saved?.ladders, today))) recs[`ladder-${i}`] = { ladder: { broken: true } };
  return recs;
}

/**
 * Notice: a hidden trigger within DETECT_RANGE is rolled once a visit. Returns true when noticed.
 * @param {number} distance metres @param {number} stealth @param {number} luck @param {boolean} sneaking @param {number} roll 1..100
 */
export const noticed = (distance, stealth, luck, sneaking, roll) => distance <= DETECT_RANGE && roll <= detectChance(stealth, luck, sneaking);

// --- Second ways in (FortAtmosphere.cs) --------------------------------------------------------------------------------
/** Undead keeps get two breaches well apart; others a postern at even ids, else a rope. */
export function secondWayKind(/** @type {number} */ id, /** @type {string} */ dungeonType) {
  if (undead(dungeonType)) return 'breaches';
  return id % 2 === 0 ? 'postern' : 'rope';
}

// --- Ladders (FortLadders.cs) -----------------------------------------------------------------------------------------
/**
 * Snap groups: per ladder -1 (never snaps) or its group. `open[g]` says a group's floor reaches a stair or the ground.
 * A ladder whose landing floor reaches nothing else is the only way there and never snaps; a closed group keeps its
 * last sound ladder (maySnap); a fort where every ladder could snap protects the one nearest the gate.
 * @param {Array<{ joined: number[], open: boolean } | null>} walks per ladder, its landing's walk (null: no landing)
 * @param {number[]} gateDistance per ladder
 */
export function ladderGroups(walks, gateDistance) {
  const n = walks.length, group = new Array(n).fill(-2), open = /** @type {boolean[]} */ ([]);
  for (let i = 0; i < n; i++) {
    if (group[i] !== -2) continue;
    const w = walks[i];
    if (!w) { group[i] = -1; continue; }
    const joined = w.joined.includes(i) ? w.joined : [...w.joined, i];
    if (!w.open && joined.length === 1) { group[i] = -1; continue; }
    for (const j of joined) if (group[j] === -2) group[j] = open.length;
    open.push(w.open);
  }
  if (n && !group.some((g) => g === -1) && !group.some((g) => g >= 0 && !open[g])) {
    let best = 0;
    for (let i = 1; i < n; i++) if (gateDistance[i] < gateDistance[best]) best = i;
    group[best] = -1;
  }
  return { group, open };
}
