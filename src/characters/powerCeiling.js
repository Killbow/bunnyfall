// @ts-check
// The two composite power ceilings: each registry's own top first, then the composite of every take.
// Blow side (fix plan R3.1, 13 WP-21, owner decision D2): registries add within their A6 category (modifiers.js
// CEILING_CATEGORY: sigil and loot are both gear) and multiply across categories, and the product passes one smooth
// curve (src/combat/balance/offence.js sustainedComposite: whole to x1.6, bending towards x2.0). Each blowRoom take is
// the step from the composite before it to the composite after it, so the registries keep multiplying their own
// number and the frame's product is the composite, whatever the order. The guard side is unchanged until R4.
import { CEILING_CATEGORY } from '../combat/core/modifiers.js';
import { sustainedComposite, SUSTAINED_MOST } from '../combat/balance/offence.js';

export const BLOW_TOPS = Object.freeze({ sigil: 12, sets: 200, loot: 240, firmament: 50, mastery: 80, martial: 40 });
export const GUARD_TOPS = Object.freeze({ loot: 55, sets: 50, firmament: 15, martial: 30, arcane: 20 });
/** The product of every registry's own top: what the blow side allowed before R3 (43.18). */
export const BLOW_TOPS_PRODUCT = Object.values(BLOW_TOPS).reduce((k, p) => k * (1 + p / 100), 1);
/** The composite's asymptote: no frame's product reaches it (x2.0). */
export const BLOW_MOST = SUSTAINED_MOST;
export const GUARD_LEAST = Object.values(GUARD_TOPS).reduce((k, p) => k * (1 - p / 100), 1);
const SLACK = 1e-6;

/** @typedef {{ k: number, per: Record<string, number>, sum?: Record<string, number> }} Held */
/** @type {Held|null} */
let _blow = null;
/** @type {Held|null} */
let _guard = null;
const held = () => ({ k: 1, per: {}, sum: {} });

export function openBlowCeiling() { const was = _blow; _blow = held(); return was; }
/** @param {Held|null} was */
export function closeBlowCeiling(was) { _blow = was; }
export function openGuardCeiling() { const was = _guard; _guard = held(); return was; }
/** @param {Held|null} was */
export function closeGuardCeiling(was) { _guard = was; }

const categoryOf = (/** @type {string|null} */ registry) => (registry == null ? 'anonymous' : CEILING_CATEGORY.blow[registry] ?? registry);
/** The composite of per-category percent sums. @param {Record<string, number>} sum */
const compositeOf = (sum) => sustainedComposite(Object.values(sum).reduce((k, p) => k * (1 + p / 100), 1));

/**
 * The percent a registry may add to the blow: its own top first, then the step of the composite.
 * @param {number} pct
 * @param {string|null} [registry]
 */
export function blowRoom(pct, registry = null) {
  if (!Number.isFinite(pct)) return 0;
  const own = (registry != null ? _blow?.per[registry] : null) ?? 1;
  const top = registry == null ? BLOW_TOPS_PRODUCT : 1 + (BLOW_TOPS[registry] ?? 0) / 100;
  const ownRoom = Math.max(0, (top / own - 1) * 100);
  const asked = Math.max(0, pct <= ownRoom + SLACK ? pct : ownRoom);
  const frame = _blow ?? held();
  const cat = categoryOf(registry);
  const sum = { ...frame.sum, [cat]: (frame.sum?.[cat] ?? 0) + asked };
  const k = frame.k;
  const next = Math.max(k, compositeOf(sum));
  const take = (next / k - 1) * 100;
  if (_blow) {
    _blow.k = next;
    _blow.sum = sum;
    if (registry != null) _blow.per[registry] = own * (1 + asked / 100);
  }
  return take;
}

/**
 * A percent already in the blow's number before the registries run (the roll pool: affix damage, heirloom), counted
 * into the frame's composite under `category` so the registries after it get only the room left. Returns nothing:
 * the caller has applied it.
 * @param {number} pct @param {string} [category]
 */
export function seedBlowRoom(pct, category = 'gear') {
  if (!_blow || !(pct > 0)) return;
  const sum = { ..._blow.sum, [category]: (_blow.sum?.[category] ?? 0) + pct };
  _blow.sum = sum;
  _blow.k = Math.max(_blow.k * (1 + pct / 100), compositeOf(sum));
}

/**
 * @param {number} less
 * @param {string|null} [registry]
 */
export function guardRoom(less, registry = null) {
  if (!Number.isFinite(less)) return 0;
  const k = _guard?.k ?? 1, own = (registry != null ? _guard?.per[registry] : null) ?? 1;
  const least = registry == null ? GUARD_LEAST : 1 - (GUARD_TOPS[registry] ?? 0) / 100;
  const room = Math.max(0, (1 - Math.max(GUARD_LEAST / k, least / own)) * 100);
  const take = less <= room + SLACK ? less : room;
  if (_guard) { _guard.k = k * (1 - take / 100); if (registry != null) _guard.per[registry] = own * (1 - take / 100); }
  return take;
}

export const ceilingProducts = () => ({ blow: _blow?.k ?? null, guard: _guard?.k ?? null });
