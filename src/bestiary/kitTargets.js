// @ts-check
// Things of the kit's a player can point at and press outdoors (a boss's plaque, a clue's carving), handed to the
// exterior's activation ray as kitDraws hands billboards to the draw: the target list (scenes/worldModes.js) takes
// `kitTargetList()`, the press hands a `kit:` key to `activateKitTarget`, and the hover names it through
// `kitHoverName` (ui/hoverPickersWorld.js), so no host grows for them. Card: tools/codex/cards/bestiary-clues.md.

export const KIT_TARGET_PREFIX = 'kit:';

/**
 * @typedef {{ key: string, aabb: { min: number[], max: number[] }, distance: number, reach: number }} KitTarget
 * @typedef {{ targets: () => KitTarget[], hoverName: (key: string) => any, activate: (key: string, mode: string) => boolean }} KitTargetSource
 */

/** @type {Set<KitTargetSource>} */
const _sources = new Set();

/** Adds a source of targets; returns its removal. @param {KitTargetSource} src */
export function addKitTargets(src) {
  _sources.add(src);
  return () => { _sources.delete(src); };
}

/** Every source's targets this frame; a key outside the kit's prefix is dropped, a throwing source stands none. */
export function kitTargetList() {
  /** @type {KitTarget[]} */
  const out = [];
  for (const s of _sources) {
    try { for (const t of s.targets() ?? []) if (typeof t?.key === 'string' && t.key.startsWith(KIT_TARGET_PREFIX)) out.push(t); } catch { /* none */ }
  }
  return out;
}

/** @param {unknown} key */
const ours = (key) => typeof key === 'string' && key.startsWith(KIT_TARGET_PREFIX);

/** The plaque's name for a key the kit stands, else null. @param {unknown} key */
export function kitHoverName(key) {
  if (!ours(key)) return null;
  for (const s of _sources) { try { const n = s.hoverName(/** @type {string} */ (key)); if (n) return n; } catch { /* next */ } }
  return null;
}

/** A press on a kit key: true when a source took it. @param {string} key @param {string} [mode] */
export function activateKitTarget(key, mode = 'grab') {
  if (!ours(key)) return false;
  for (const s of _sources) { try { if (s.activate(key, mode)) return true; } catch (e) { console.warn('[bestiary] target', e?.message ?? e); return true; } }
  return false;
}
