// @ts-check
// BUNNYFALL (2026-12-09): A RELAY BOSS'S AREA BLOWS ON THE PLAYER'S OWN ALLIES. Vaskarra's charge and spit
// (systems/mine/widowHost.js) and the Orrery Heart's shards and slams (systems/engineFall/engineHeartHost.js) are judged
// on each page against its own player; this lets the same blows land on the companions and summons that page runs
// (team PlayerAlly, not a peer's puppet), each at the same share of its own maximum health as the player takes. The
// blow goes through the ally's own damage door (`hurtFromFoe`, no striker), so a companion falls as it does to any
// foe's blow and a summon dies as it would. Peers' allies are judged on their owners' pages.

/** The live allies this page runs in a pool (an array, or a function giving one). @param {any} pool @returns {any[]} */
export function localAllies(pool) {
  const list = typeof pool === 'function' ? pool() : pool;
  if (!Array.isArray(list)) return [];
  return list.filter((f) => !!f && !f.dead && !f.puppet && f.entity?.team === 'PlayerAlly' && f.entity.health > 0 && Array.isArray(f.ai?.feet));
}

/** The damage a share of an ally's maximum health makes: at least 1, as the player's. @param {any} f @param {number} share */
export const allyShareDamage = (f, share) => Math.max(1, Math.ceil(share * Math.max(1, Number(f?.entity?.maxHealth) || 1)));

/**
 * `share` of the ally's maximum health through its damage door. Returns the damage sent (0 when it has no door).
 * @param {any} f @param {number} share @param {number[] | null} [dir]
 */
export function hurtAllyShare(f, share, dir = null) {
  if (!(share > 0) || typeof f?.hurtFromFoe !== 'function') return 0;
  const n = allyShareDamage(f, share);
  try { f.hurtFromFoe(n, dir, null); } catch (e) { console.warn('[boss] an ally\'s hurt', /** @type {any} */ (e)?.message ?? e); return 0; }
  return n;
}
