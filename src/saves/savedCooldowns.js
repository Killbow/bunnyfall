// @ts-check
// Cooldowns that must outlive a reload. Their owners keep them on play time (performance.now), which restarts with the
// page, so the save holds each timer's seconds left: { [book]: { [timer]: seconds } }. A save made before this field
// loads every timer as it stands, and a restored wait only lengthens a live one, so a load never readies a cooldown.

export const SAVED_COOLDOWN_MAX_S = 3600;
const KEY_MAX = 64, TIMERS_MAX = 64;

/** @typedef {{ take: (entity: any) => Record<string, number> | null | undefined, give: (entity: any, left: Record<string, number>) => void }} CooldownBook */
/** @type {Map<string, CooldownBook>} */
const _books = new Map();

/** @param {string} key @param {CooldownBook | null} book */
export function registerSavedCooldowns(key, book) {
  if (book && typeof book.take === 'function' && typeof book.give === 'function') _books.set(key, book);
  else _books.delete(key);
}

/** @param {unknown} raw @returns {Record<string, number>} */
function cleanTimers(raw) {
  /** @type {Record<string, number>} */
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let n = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (n >= TIMERS_MAX) break;
    if (k.length > KEY_MAX || typeof v !== 'number' || !(v > 0)) continue;
    out[k] = Math.round(Math.min(v, SAVED_COOLDOWN_MAX_S) * 10) / 10;
    n++;
  }
  return out;
}

/** @param {any} entity @returns {Record<string, Record<string, number>>} */
export function takeSavedCooldowns(entity) {
  /** @type {Record<string, Record<string, number>>} */
  const out = {};
  for (const [key, book] of _books) {
    try {
      const left = cleanTimers(book.take(entity));
      if (Object.keys(left).length) out[key] = left;
    } catch (e) { console.warn(`[save] cooldowns ${key}:`, /** @type {any} */ (e)?.message ?? e); }
  }
  return out;
}

/** @param {any} entity @param {unknown} saved */
export function giveSavedCooldowns(entity, saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
  for (const [key, book] of _books) {
    const left = cleanTimers(/** @type {Record<string, unknown>} */ (saved)[key]);
    if (!Object.keys(left).length) continue;
    try { book.give(entity, left); } catch (e) { console.warn(`[save] cooldowns ${key}:`, /** @type {any} */ (e)?.message ?? e); }
  }
}
