// @ts-check
// BUNNYFALL (2026-12-12, mine traits batch B): where a spell went off - an area spell's explosion or a missile's impact,
// with its element (spellcast.js ELEMENTS) - for whatever listens (a Gassy mine's pockets, systems/mine/mineTraitStand.js).
// hostMagic.js tells it; listeners must be cheap and must not throw into the spell code.

/** @type {Set<(pos: number[], element: number) => void>} */
const listeners = new Set();

/** Listen for spell bursts; returns the call that stops listening. */
export function onSpellBurst(/** @type {(pos: number[], element: number) => void} */ fn) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** A spell of element `element` went off at `pos`. */
export function spellBurst(/** @type {number[]} */ pos, /** @type {any} */ element) {
  if (!listeners.size || !pos || !Number.isInteger(element)) return;
  for (const fn of [...listeners]) { try { fn([pos[0], pos[1], pos[2]], element); } catch (e) { console.warn('[spellBurst] a listener threw', e); } }
}
