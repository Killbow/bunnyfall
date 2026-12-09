// @ts-check
// BUNNYFALL (2026-12-09): BODIES ONLY THE PLAYER'S OWN ALLIES FIGHT. A relay-run boss that is not one of the page's foes
// (the Orrery Heart, systems/engineFall/engineBossHits.js) offers a foe-shaped record here while its player may strike
// it; the companions and summons this page runs (team PlayerAlly, not a peer's puppet) add it to their target choice
// (characters/exteriorFoes.js) and their shafts may meet it (combat/arrowFlight.js, `allyOnly`), while hostile foes,
// peers' puppets and the player's own swings and shafts never see it. The record carries its own damage door
// (`hurtFromFoe`), which sends the blow to the relay.

/** @type {Set<() => any>} */ const sources = new Set();
const NONE = Object.freeze([]);

/** Offer a source of one record (or null). Returns the call that takes it back. @param {() => any} fn */
export function addAllyTargetSource(fn) {
  sources.add(fn);
  return () => { sources.delete(fn); };
}

/** Every record offered now. @returns {readonly any[]} */
export function allyOnlyBodies() {
  if (!sources.size) return NONE;
  /** @type {any[]} */ const out = [];
  for (const fn of sources) {
    let r = null;
    try { r = fn(); } catch { r = null; }
    if (r && !r.dead && Array.isArray(r.ai?.feet)) out.push(r);
  }
  return out;
}

/** A local ally of this page: a companion or summon it runs itself. @param {any} f */
export const isLocalAlly = (f) => !!f && !f.dead && !f.puppet && f.entity?.team === 'PlayerAlly';

/** The records a foe may add to its candidates: only a local ally gets any. @param {any} f */
export const allyExtraTargets = (f) => (isLocalAlly(f) ? allyOnlyBodies() : NONE);

/** The records as the arrows' foe targets, each marked `allyOnly`: only a shaft aimed at it meets it. */
export const allyOnlyArrowTargets = () => allyOnlyBodies().map((r) => ({ feet: r.ai.feet, ref: r, allyOnly: true }));
