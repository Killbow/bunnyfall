// @ts-check
// A leaf with no imports: the boss doors (exteriorFoes.js, dungeonContext.js) and the boss laws (eliteFoes.js,
// systems/sifrit/sifritLaw.js) read it.
//
// INTERIM (fix plan S2.5, ENM-16; C6 in R4 replaces the caps): a boss's per-hit cap holds per CAST, not per health
// write. A three-effect spell is three writes of one cast (effects.js passes the same `cast` id with each), so it takes
// the cap once, as a single-effect spell does. A damage-over-time round has an id of its own. A write with no id (a
// swing, an arrow, an older peer's frame) is a cast of its own and is capped alone, as before.

const KEEP = 32;   // casts remembered per target and cap: enough for every spell in flight at once

/**
 * What a write of `damage` may take under a per-cast `cap`, given what the same cast already took from this target
 * under the same kind of cap (`kind` keeps a boss's two caps, staffBossHit and Sifrit's, apart).
 * @param {any} entity
 * @param {string} kind
 * @param {string|number|null|undefined} cast
 * @param {number} cap
 * @param {number} damage
 */
export function capPerCast(entity, kind, cast, cap, damage) {
  if (!(damage > 0)) return damage;
  if (cast == null || !entity || typeof entity !== 'object') return Math.min(damage, cap);
  /** @type {Map<string, number>} */
  let book = entity._castTaken;
  if (!book) {
    book = new Map();
    Object.defineProperty(entity, '_castTaken', { value: book, enumerable: false, configurable: true, writable: true });
  }
  const key = `${kind}|${cast}`;
  const taken = book.get(key) ?? 0;
  const d = Math.max(0, Math.min(damage, cap - taken));
  book.delete(key);
  book.set(key, taken + d);
  if (book.size > KEEP) book.delete(/** @type {string} */ (book.keys().next().value));
  return d;
}

/**
 * The cast key of a peer's spell write on a hit frame (`q`, the striker's cast id), named by the striker so it can
 * never meet one of this client's own ids. Null for a frame without one (an older client), which is capped per write.
 * @param {string} from
 * @param {any} data
 */
export const peerCastOf = (from, data) => (Number.isSafeInteger(data?.q) && data.q > 0 && typeof from === 'string' ? `${from}:${data.q}` : null);
