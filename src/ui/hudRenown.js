// @ts-check
import { RENOWN_MAX, renownForXp, renownProgress, groupedXp } from '../net/renown.js';

/** @typedef {{ level: number|null, xp: number|null, pending?: number }} RenownHudSource */

export const RENOWN_HUD_TOP = 'Highest';

/** @type {(() => RenownHudSource|null)|null} */
let _source = null;

export function setHudRenown(fn) { _source = typeof fn === 'function' ? fn : null; }

/**
 * @param {number|null} level
 * @param {number|null} xp
 * @param {number} [pending]
 */
export function renownHudView(level, xp, pending = 0) {
  if (!Number.isSafeInteger(level) || level < 1 || level > RENOWN_MAX) return null;
  if (!Number.isSafeInteger(xp) || xp < 0 || renownForXp(xp) !== level) return { level, bar: false, frac: 0, ghost: 0, text: '' };
  const p = renownProgress(xp);
  if (p.need <= 0) return { level, bar: true, frac: 1, ghost: 0, text: RENOWN_HUD_TOP };
  const more = Number.isFinite(pending) && pending > 0 ? Math.trunc(pending) : 0;
  return { level, bar: true, frac: p.frac, ghost: Math.min(1 - p.frac, more / p.need), text: `${groupedXp(p.into)} / ${groupedXp(p.need)} XP` };
}

export function hudRenown() {
  if (!_source) return null;
  try {
    const s = _source();
    return s ? renownHudView(s.level, s.xp, s.pending ?? 0) : null;
  } catch { return null; }
}
