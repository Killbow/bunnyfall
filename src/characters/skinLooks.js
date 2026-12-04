// @ts-check
// BUNNYFALL: the looks runtime. Each tick it works out which paperdoll skin this character wears (rules by
// situation, or a hand pick) and hands it to the skin look once it has held for SKIN_SETTLE_MS. A hand pick and the
// first look after a load apply at once.
import { resolveSkin } from './skinResolve.js';
import { setLookSkin, approvedSkins, wornSkinId, skinArtOf, skinsKnown } from './customSkins.js';
import { skinLooksGet, skinLooksSet } from '../net/accountClient.js';
import { skinRules, skinIdOk } from '../net/skinLaw.js';

/** @typedef {import('./skinResolve.js').Situation} Situation */
export const SKIN_SETTLE_MS = 150;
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
  /** The look the rules last resolved to, and since when: a change waits until it has held SKIN_SETTLE_MS. */
  /** @type {string|null|undefined} */ let wanted;
  let wantSince = 0;
  /** Set by a hand pick or a return to the rules: the next tick applies without waiting. */
  let urgent = false;
  /** False until the first look for this character is known (cache or network), so login shows one change. */
  let loaded = true;

  const prefetch = () => { for (const id of new Set([...(defaultSkin ? [defaultSkin] : []), ...Object.values(rules)])) skinArtOf(id); };
  /** @param {any} d */
  function take(d) {
    defaultSkin = skinIdOk(d?.default) ? d.default : null;
    rules = skinRules(d?.rules);
    prefetch();
  }
  const cache = () => { try { storage?.setItem?.(cacheKey(/** @type {string} */ (charId)), JSON.stringify({ default: defaultSkin, rules })); } catch { } };
  /** @param {string} id @returns {boolean} */
  function fromCache(id) {
    try { const raw = storage?.getItem?.(cacheKey(id)); if (raw) { take(JSON.parse(raw)); return true; } } catch { }
    return false;
  }
  /** @param {string} id */
  async function load(id) {
    try {
      const door = io();
      const r = door ? await skinLooksGet(door, id) : null;
      if (r?.ok && charId === id) { take(r.data); cache(); }
    } catch { }
    if (charId === id) loaded = true;
  }

  let catalog = approvedSkins();
  let approved = new Set(catalog.map((skin) => skin.id));
  function automatic() {
    if (catalog !== approvedSkins()) {
      catalog = approvedSkins();
      approved = new Set(catalog.map((skin) => skin.id));
    }
    return resolveSkin({ situation: situation(), rules, defaultSkin, accountWorn: wornSkinId(), approved });
  }

  function resolve() {
    const auto = automatic();
    if (hand !== undefined && auto.why !== 'beast' && auto.why === handAt && (hand === null || approved.has(hand))) {
      return { id: hand, why: 'hand' };
    }
    hand = undefined;
    return auto;
  }

  function tick() {
    const id = character();
    if (id !== charId) {
      charId = id; defaultSkin = null; rules = {}; hand = undefined; handAt = null; applied = undefined; wanted = undefined;
      loaded = !id || fromCache(id);
      if (id) void load(id);
    }
    // Nothing is applied before the account's skins are known, or the first look would be the plain doll.
    if (!loaded || !skinsKnown()) return;
    const { id: want } = resolve();
    const t = now();
    if (want !== wanted) { wanted = want; wantSince = t; }
    const asked = urgent; urgent = false;
    if (want === applied) return;
    if (applied !== undefined && !asked && t - wantSince < SKIN_SETTLE_MS) return;
    applied = want;
    setLookSkin(want);
  }

  return {
    tick,
    /** @param {string|null} id */
    pickByHand(id) { handAt = automatic().why; hand = id; urgent = true; tick(); },
    followRules() { hand = undefined; urgent = true; tick(); },
    /** @param {string|null} def @param {Record<string, string>} r */
    async save(def, r) {
      const id = charId;
      const door = io();
      if (!id || !door) return { ok: false, error: 'auth' };
      const res = await skinLooksSet(door, { character: id, default: def, rules: r });
      if (res?.ok && charId === id) { take(res.data); cache(); urgent = true; tick(); }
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
