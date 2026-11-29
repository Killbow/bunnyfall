// @ts-check
import { postItemHead, POST_BATCH_RE } from './postLaw.js';
import { sdSpoilsSlot } from '../worldEvents/sdSpoilsRoll.js';
import { egSpoilsOf } from '../systems/eliteGates/egSpoils.js';

export const LOST_BATCH = 'lost-';
export const LOST_INDEX_MAX = 32;
export const LOST_ITEM_BYTES = 4096;
// The service reads a send's body up to LOST_BODY_MAX, past the 4 KiB MAX_BODY_BYTES that other routes use.
export const LOST_BODY_MAX = 32 * 1024;
export const LOST_WINDOW_S = 8 * 24 * 3600;
export const LOST_WAITING_MAX = 150;
export const LOST_OWED_MAX_MS = LOST_WINDOW_S * 1000;
export const LOST_FINAL = Object.freeze(['post-needs-account', 'lost-pieces', 'lost-item', 'lost-spent', 'lost-full', 'body', 'not-found', 'method']);

/**
 * @param {unknown} day
 * @returns {{ kind: 'gate', day: number, key: string } | { kind: 'sd', slot: number, key: string } | { kind: 'eg', b: string, w: number, key: string } | null}
 */
export function lostKillOf(day) {
  if (Number.isSafeInteger(day)) return /** @type {number} */ (day) >= 1 ? { kind: 'gate', day: /** @type {number} */ (day), key: `gate-${day}` } : null;
  const slot = sdSpoilsSlot(day);
  if (slot != null) return { kind: 'sd', slot, key: `sd-${slot}` };
  const eg = egSpoilsOf(day);
  return eg ? { kind: 'eg', b: eg.b, w: eg.w, key: `eg-${eg.b}-${eg.w}` } : null;
}

// A piece's batch is `lost-<kill>-<i>`, one per piece per account, so a repeated send adds nothing.
export const lostBatchOf = (/** @type {{ key: string }} */ kill, /** @type {number} */ i) => `${LOST_BATCH}${kill.key}-${i}`;
export const isLostBatch = (/** @type {unknown} */ batch) => typeof batch === 'string' && batch.startsWith(LOST_BATCH);

/**
 * @param {unknown} pieces
 * @returns {{ pieces: Array<{ i: number, item: any }> } | { error: 'lost-pieces' }}
 */
export function lostPiecesOf(pieces) {
  if (!Array.isArray(pieces) || pieces.length < 1 || pieces.length > LOST_INDEX_MAX) return { error: 'lost-pieces' };
  const seen = new Set(), out = [];
  for (const p of pieces) {
    const i = p?.i, item = p?.item;
    if (!Number.isSafeInteger(i) || i < 0 || i >= LOST_INDEX_MAX || seen.has(i)) return { error: 'lost-pieces' };
    if (!item || typeof item !== 'object' || Array.isArray(item) || item.provenance != null || !postItemHead(item)) return { error: 'lost-pieces' };
    const { uid: _uid, ...kept } = item;
    let bytes = 0;
    try { bytes = new TextEncoder().encode(JSON.stringify(kept)).byteLength; } catch { return { error: 'lost-pieces' }; }
    if (bytes > LOST_ITEM_BYTES) return { error: 'lost-pieces' };
    seen.add(i);
    out.push({ i, item: kept });
  }
  return { pieces: out };
}

if (!POST_BATCH_RE.test(lostBatchOf({ key: `eg-${'f'.repeat(16)}-99999` }, LOST_INDEX_MAX - 1))) throw new Error('LOST-SPOILS: a batch past the post\'s shape');
