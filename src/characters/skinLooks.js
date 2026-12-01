// @ts-check
// BUNNYFALL: the looks runtime. Each tick it works out which paperdoll skin this character wears (rules by
// situation, or a hand pick) and hands it to the skin look once it has held for SKIN_SETTLE_MS.
import { resolveSkin, matchedSituation } from './skinResolve.js';
import { setLookSkin, approvedSkins, wornSkinId, skinArtOf } from './customSkins.js';
import { skinLooksGet, skinLooksSet } from '../net/accountClient.js';
import { skinRules, skinIdOk } from '../net/skinLaw.js';

/** @typedef {import('./skinResolve.js').Situation} Situation */
export const SKIN_SETTLE_MS = 2000;
const cacheKey = (/** @type {string} */ id) => `bunnyfall.skinLooks.${id}`;

/**
 * @param {{ io: () => any, character: () => string|null, situation: () => Situation, now: () => number, storage: any }} o
 */
export function createSkinLooks({ io, character, situation, now, storage }) {
  /** @type {string|null} */ let charId = null;
  /** @type {string|null} */ let defaultSkin = null;
  /** @type {Record<string, string>} */ let rules = {};
  /** @type {string|null|undefined} */ let hand;
  /** @type {string|null} */ let handAt = null;
  /** @type {string|null|undefined} */ let applied;
  let appliedAt = -Infinity;

  const prefetch = () => { for (const id of new Set([...(defaultSkin ? [defaultSkin] : []), ...Object.values(rules)])) skinArtOf(id); };
  /** @param {any} d */
  function take(d) {
    defaultSkin = skinIdOk(d?.default) ? d.default : null;
    rules = skinRules(d?.rules);
    prefetch();
  }
  const cache = () => { try { storage?.setItem?.(cacheKey(/** @type {string} */ (charId)), JSON.stringify({ default: defaultSkin, rules })); } catch { } };
  /** @param {string} id */
  function fromCache(id) {
    try { const raw = storage?.getItem?.(cacheKey(id)); if (raw) take(JSON.parse(raw)); } catch { }
  }
  /** @param {string} id */
  async function load(id) {
    let ok = false;
    try {
      const door = io();
      const r = door ? await skinLooksGet(door, id) : null;
      if (r?.ok && charId === id) { take(r.data); cache(); ok = true; }
    } catch { }
    if (!ok && charId === id) fromCache(id);
  }

  function resolve() {
    const approved = new Set(approvedSkins().map((k) => k.id));
    const sit = situation();
    if (hand !== undefined) {
      if (matchedSituation(sit) !== handAt || (typeof hand === 'string' && !approved.has(hand))) hand = undefined;
    }
    return resolveSkin({ situation: sit, rules, defaultSkin, accountWorn: wornSkinId(), approved, hand });
  }

  return {
    tick() {
      const id = character();
      if (id !== charId) {
        charId = id; defaultSkin = null; rules = {}; hand = undefined; handAt = null;
        if (id) void load(id);
      }
      const { id: want } = resolve();
      if (want === applied) return;
      const t = now();
      if (t - appliedAt < SKIN_SETTLE_MS) return;
      applied = want; appliedAt = t;
      setLookSkin(want);
    },
    /** @param {string|null} id */
    pickByHand(id) { hand = id; handAt = matchedSituation(situation()); },
    followRules() { hand = undefined; },
    /** @param {string|null} def @param {Record<string, string>} r */
    async save(def, r) {
      const id = charId;
      const door = io();
      if (!id || !door) return { ok: false, error: 'auth' };
      const res = await skinLooksSet(door, { character: id, default: def, rules: r });
      if (res?.ok && charId === id) { take(res.data); cache(); }
      return res;
    },
    state() {
      const { id, why } = resolve();
      return { id, why: String(why), defaultSkin, rules };
    },
  };
}

/** @type {ReturnType<typeof createSkinLooks>|null} */
let _current = null;
export const currentSkinLooks = () => _current;
export const setCurrentSkinLooks = (/** @type {ReturnType<typeof createSkinLooks>|null} */ looks) => { _current = looks; };
