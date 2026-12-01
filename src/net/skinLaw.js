// @ts-check
export const SKIN_MAX_PER_ACCOUNT = 15;
export const SKIN_MAX_PENDING = 3;
export const SKIN_HEIGHT_MIN = 0.5;
export const SKIN_HEIGHT_MAX = 1.2;
export const SKIN_HEIGHT_STEP = 0.05;
export const SKIN_PNG_MAX_BYTES = 150 * 1024;
export const SKIN_W_MIN = 24, SKIN_W_MAX = 256;
export const SKIN_H_MIN = 48, SKIN_H_MAX = 512;
export const SKIN_BODY_MAX = 2 * Math.ceil(SKIN_PNG_MAX_BYTES * 4 / 3) + 2048;
export const SKIN_NAME_MAX = 24;
export const SKIN_NOTE_MAX = 200;
export const SKIN_STATUS = Object.freeze(['pending', 'approved', 'rejected']);
export const SKIN_ID_RE = /^sk-[0-9a-f]{12}$/;

export const skinIdOk = (/** @type {unknown} */ v) => typeof v === 'string' && SKIN_ID_RE.test(v);

/** @typedef {'swim'|'ride'|'drawn'|'rest'|'inside'|'dungeon'|'town'|'night'} SkinSituation */
/** Situations a character may name a skin for. Underwater counts as `swim`. */
export const SKIN_SITUATIONS = /** @type {readonly SkinSituation[]} */ (Object.freeze(['swim', 'ride', 'drawn', 'rest', 'inside', 'dungeon', 'town', 'night']));

/** Keeps only known situations whose value is a skin id. @param {unknown} v @returns {Record<string, string>} */
export function skinRules(v) {
  /** @type {Record<string, string>} */
  const out = {};
  if (!v || typeof v !== 'object') return out;
  const o = /** @type {Record<string, unknown>} */ (v);
  for (const k of SKIN_SITUATIONS) { const id = o[k]; if (typeof id === 'string' && skinIdOk(id)) out[k] = id; }
  return out;
}

export function skinHeight(/** @type {unknown} */ v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  const s = Math.round(v / SKIN_HEIGHT_STEP) * SKIN_HEIGHT_STEP;
  const r = Math.round(s * 100) / 100;
  return r >= SKIN_HEIGHT_MIN - 1e-9 && r <= SKIN_HEIGHT_MAX + 1e-9 ? r : null;
}

export function skinName(/** @type {unknown} */ v) {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length >= 2 && s.length <= SKIN_NAME_MAX ? s : null;
}

export const skinNote = (/** @type {unknown} */ v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, SKIN_NOTE_MAX) : '');

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
export function skinPngSize(/** @type {Uint8Array} */ b) {
  if (!(b instanceof Uint8Array) || b.length < 33 || b.length > SKIN_PNG_MAX_BYTES) return null;
  for (let i = 0; i < 8; i++) if (b[i] !== PNG_SIG[i]) return null;
  if (!(b[12] === 0x49 && b[13] === 0x48 && b[14] === 0x44 && b[15] === 0x52)) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const w = dv.getUint32(16), h = dv.getUint32(20);
  return w >= SKIN_W_MIN && w <= SKIN_W_MAX && h >= SKIN_H_MIN && h <= SKIN_H_MAX ? { w, h } : null;
}

export const SKIN_WORDS = Object.freeze({
  'skin-bad': 'That upload is not a usable skin. It needs a name, a height from 0.5 to 1.2 and two PNG pictures.',
  'skin-png': 'The pictures must be PNG files, between 24 x 48 and 256 x 512 pixels, under 150 KB each.',
  'skin-same-size': 'The front and the back must be the same size in pixels.',
  'skin-full': 'You have as many skins as an account may keep. Delete one first.',
  'skin-pending-full': 'Three skins are already waiting for review. Wait for a decision first.',
  'skin-need-account': 'Skins belong to a registered account. Register first.',
  'skin-gone': 'That skin is not there.',
  'skin-disabled': 'Staff have switched custom paperdolls off for your account.',
  'skin-not-approved': 'Only an approved skin can be worn.',
});
