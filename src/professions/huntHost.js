// @ts-check
import { bodyKey, utcDayOfMs } from '../net/nodeLaw.js';
import {
  hideOfFoe, tierOpen, TIER_RANKS, knifeBand, SKINNING_KNIFE, KNIFE_CHECKS, KNIFE_REFUSALS, HIGH_HIDES_PER_DAY,
  HIGH_HIDE_TIER, TRACKER_M, KNIFE_WHERE, KNIFE_WHERE_WORDS, TRACE_ACT, storesFullIn, goneIn, fullWordsIn, HIDES,
} from '../net/professionLaw.js';
import { trophyBeastName } from '../systems/hunt/trophies.js';
import { t } from '../ui/textManager.js';
import { enemyDisplayName } from '../characters/enemyBasics.js';
import { createTraceAct } from './traceAct.js';
import { actChecksRefusal, foragingToolIn } from './foragingInstall.js';
import { materialLabel } from './profItems.js';
import { liveStat } from '../characters/statMods.js';
import { getPref } from '../ui/uiPrefs.js';
import { CORPSE_ACTIVATION_DISTANCE } from '../player/activate.js';
import { PITCH_FLOOR } from '../player/lookFilter.js';

export const KNIFE_HAND = Object.freeze({ group: 'Weapons', templateIndex: 113, material: 0 });
// Reach is the classic corpse activation distance, so the knife reaches any body the loot does.
export const BODY_REACH = CORPSE_ACTIVATION_DISTANCE;
export const BODY_LIFT = 0.2;
export const BODY_MARK = Object.freeze({ w: 2.2, h: 1.0 });
export const BODY_STEEPEST_DEG = -((PITCH_FLOOR * 180) / Math.PI - TRACE_ACT.spanPitchDeg - 1);

/** @param {(b: Uint8Array<ArrayBuffer>) => void} rand */
export function bodyId(rand) {
  const b = new Uint8Array(6);
  rand(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** @param {{ nowMs: () => number, rand?: (b: Uint8Array<ArrayBuffer>) => void }} deps */
export function createBodyStamps({ nowMs, rand = (b) => { globalThis.crypto.getRandomValues(b); } }) {
  let stamps = new WeakMap();
  return {
    stamp(entity) {
      if (!entity || typeof entity !== 'object') return null;
      const hide = hideOfFoe(entity.mobileType);
      if (!hide) return null;
      const s = Object.freeze({ key: bodyKey({ day: utcDayOfMs(nowMs()), id: bodyId(rand) }), foe: entity.mobileType, tier: hide.tier, hide: hide.key });
      stamps.set(entity, s);
      return s;
    },
    // A stamp lapses once its UTC day ends, as the service lets its key lapse.
    of: (entity) => {
      const s = entity && typeof entity === 'object' ? stamps.get(entity) ?? null : null;
      return s && s.key.startsWith(`body:${utcDayOfMs(nowMs())}:`) ? s : null;
    },
    clear() { stamps = new WeakMap(); },
  };
}

/**
 * @param {readonly any[]|null|undefined} foes
 * @param {{ of: (e: any) => any }} stamps
 * @param {(f: any) => number[]|null|undefined} placeOf
 * @param {(f: any) => string|null|undefined} [keyOf]
 */
export function bodiesOf(foes, stamps, placeOf, keyOf = () => null) {
  const out = [];
  for (const f of foes ?? []) {
    if (!f?.dead || !f.corpse) continue;
    const s = stamps.of(f.entity);
    if (!s) continue;
    out.push({ key: s.key, foe: s.foe, tier: s.tier, hide: s.hide, at: () => placeOf(f) ?? null, lift: BODY_LIFT, reach: BODY_REACH, lootKey: () => keyOf(f) ?? null });
  }
  return out;
}

/**
 * @param {string} mode
 * @param {{ street?: any, dungeon?: any, interior?: any }} pools
 * @param {{ of: (e: any) => any }} stamps
 */
export function bodiesHere(mode, { street = null, dungeon = null, interior = null } = {}, stamps) {
  const pool = mode === 'dungeon' ? dungeon : mode === 'interior' ? interior : street;
  if (!pool) return [];
  return bodiesOf(pool.foes, stamps, (f) => pool.corpseAt?.(f), (f) => pool.corpseKeyOf?.(f));
}

/**
 * @param {readonly any[]|null|undefined} foes
 * @param {number[]} at
 */
export function trackerMarks(foes, at) {
  const out = [];
  for (const f of foes ?? []) {
    const feet = f?.ai?.feet;
    if (!f || f.dead || !feet || !hideOfFoe(f.entity?.mobileType ?? f.mobileType)) continue;
    if (Math.hypot(feet[0] - at[0], feet[2] - at[2]) <= TRACKER_M) out.push([feet[0], feet[2]]);
  }
  return out;
}

const foeName = (mobileType) => enemyDisplayName(mobileType) ?? 'body';

/** @param {{ body: any, taken: boolean, counting: boolean, rank: number, storesFull: (key: string) => boolean, high: number, loot?: boolean, where?: string|null, steep?: boolean, fullWords?: string }} o */
export function huntPlan({ body, taken, counting, rank, storesFull, high, loot = false, where = null, steep = false, fullWords = 'Stores full' }) {
  const name = foeName(body.foe);
  const harvest = 'hide';
  const verb = `Skin the ${name}`;
  const rankWord = `Hunting ${rank}`;
  if (loot) return { harvest, verb: `Search the ${name}`, rest: '', ready: false, loot: true };
  if (taken) return { harvest, verb: `The ${name} - skinned`, rest: '', ready: false };
  if (counting) return { harvest, verb, rest: 'being counted', ready: false };
  if (where) return { harvest, verb, rest: where, ready: false };
  if (steep) return { harvest, verb, rest: 'step back', ready: false };
  if (body.tier >= HIGH_HIDE_TIER && high >= HIGH_HIDES_PER_DAY) return { harvest, verb, rest: `${high} of ${HIGH_HIDES_PER_DAY} rare hides today`, ready: false, full: true };
  if (!tierOpen(rank, body.tier)) return { harvest, verb, rest: `needs Hunting ${TIER_RANKS[body.tier - 1]}`, ready: false, needsRank: TIER_RANKS[body.tier - 1] };
  if (storesFull(body.hide)) return { harvest, verb, rest: `${fullWords} - ${materialLabel(body.hide)}`, ready: false };
  return { harvest, verb, rest: rankWord, ready: true };
}

export const trophyLine = (/** @type {number} */ foe) => t('hunt.trophy.hunted', 'A trophy of the {beast}. It is in your pack.', { beast: trophyBeastName(foe) });

/**
 * @param {{ book: any, bodies: () => any[], openLoot?: ((key: string) => void)|null, trophy?: ((foe: number, entity: any) => boolean)|null }} deps
 * @returns {import('./gatherHost.js').GatherKind}
 */
export function huntKind({ book, bodies, openLoot = null, trophy = null }) {
  const searchable = (b) => !openLoot || !!b?.lootKey?.();
  const skinned = new Map();
  const mounted = new Set();
  return {
    id: 'body',
    professions: Object.freeze(['hunting']),
    nodesOf: () => [],
    looseNodesOf: ({ entity }) => (foragingToolIn(entity, SKINNING_KNIFE.templateIndex) ? bodies() : []),
    flatsOf: () => [],
    gone: (b) => goneIn(book, b.key, 'hide'),
    mark: (b) => (goneIn(book, b.key, 'hide') ? null : BODY_MARK),
    marksLoose: true,
    tools: Object.freeze([SKINNING_KNIFE.templateIndex]),
    nodeName: (b) => foeName(b.foe),
    plan(b, { rank, pitch = null }) {
      const hunt = book.state.hunt ?? { hides: 0, high: 0 };
      const plan = huntPlan({
        body: b, taken: book.taken(b.key, 'hide'), counting: book.counting(b.key, 'hide'), rank: rank('hunting'),
        storesFull: (key) => storesFullIn(book, key), fullWords: fullWordsIn(book), high: hunt.high ?? 0,
        where: actChecksRefusal(KNIFE_WHERE, KNIFE_WHERE_WORDS),
        steep: Number.isFinite(pitch) && pitch < BODY_STEEPEST_DEG,
      });
      return { ...plan, profession: 'hunting' };
    },
    rows(b, ctx) {
      const skin = { ...this.plan(b, ctx), id: 'hide' };
      if (!searchable(b)) return [skin];
      const key = openLoot ? b.lootKey() : null;
      const search = huntPlan({ body: b, taken: false, counting: false, rank: 0, storesFull: () => false, high: 0, loot: true });
      return [skin, { ...search, profession: 'hunting', id: 'search', ...(key ? { open: () => openLoot?.(key) } : {}) }];
    },
    start(b, plan, { entity, rank, keyLabel, tool = null, byPress = false }) {
      const used = tool ?? (byPress || null);
      const refusal = actChecksRefusal(KNIFE_CHECKS, KNIFE_REFUSALS);
      if (refusal) return { refused: refusal };
      return {
        act: createTraceAct({
          tier: b.tier, rank: rank('hunting'),
          band: knifeBand({ intelligence: liveStat(entity, 'intelligence'), agility: liveStat(entity, 'agility') }),
          tracker: book.track('hunting')?.specs?.[50] === 'tracker',
          gentle: getPref('gentleActs') === true,
        }),
        harvest: plan.harvest, tool: foragingToolIn(entity, SKINNING_KNIFE.templateIndex), profession: 'hunting', label: used ? '' : keyLabel('Interact'),
        heldByUse: !!used,
        ask: (skinned.set(b.key, b.foe), { foe: b.foe }),
        material: b.hide,
        hand: (a) => (a.tool ? KNIFE_HAND : null),
      };
    },
    tally: () => ({ n: book.state.hunt?.hides ?? 0 }),
    answered(/** @type {any} */ d, /** @type {(t: string) => void} */ toast, /** @type {any} */ o = null) {
      if (!d?.trophy || !d.node || mounted.has(d.node) || typeof trophy !== 'function') return;
      mounted.add(d.node);
      const foe = skinned.get(d.node) ?? HIDES.find((h) => h.key === d.material)?.foes?.[0];
      if (Number.isSafeInteger(foe) && trophy(foe, o?.entity ?? null)) toast(trophyLine(foe));
    },
    cleanNote: () => ' (a clean pelt)',
    actNote: (rep) => {
      if (!rep) return '';
      if (rep.clean) return ' (a clean pelt)';
      if (rep.torn) return ' (a torn pelt, its part lost)';
      if (rep.score >= TRACE_ACT.clean) return rep.seconds < TRACE_ACT.minS ? ' (a true line, too quick for a clean pelt)' : ' (a true line, too slow for a clean pelt)';
      return '';
    },
    title: () => 'Hunter',
  };
}
