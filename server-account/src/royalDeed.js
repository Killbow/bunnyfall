// @ts-check
// ROYAL CARAVAN (phase D): the relay's sealed question "does account `s` own a Royal Caravan?" (net/royalWagon/royalDeed.js).
// The answer is read off the account's living realm characters' saves. A save's text is kept in the SAVES bucket
// (`obj` is its object key, not its text), so the saves are read, at most REALM_CHARACTERS_MAX of them, and the
// first that holds a royal wagon item answers yes.
import { openRoyalDeed, savesHoldRoyal, ROYAL_DEED_MAX_BYTES, ROYAL_DEED_SIG_HEADER } from '../../src/net/royalWagon/royalDeed.js';
import { gatePublicKey } from './signing.js';
import { readCapped } from './routeHelpers.js';
import { realmSaveTextOf, REALM_CHARACTERS_MAX } from './realm.js';

const ROYAL_MARK = '"wagonKind":"royal"';

/**
 * `{ owns }`, or `{ error }` for a deed that is too large, unsealed, altered or stale, or when a save cannot be read.
 * @param {{ db: any, env: any, bucket?: any, subtle: SubtleCrypto, nowS: number, publicKey?: CryptoKey | null }} ctx
 * @param {Request} request
 * @returns {Promise<{ owns: boolean } | { error: string }>}
 */
export async function royalDeedAnswer(ctx, request) {
  const { db, env, subtle, nowS } = ctx;
  const bytes = await readCapped(request, ROYAL_DEED_MAX_BYTES);
  if (!bytes) return { error: 'too-large' };
  const publicKey = ctx.publicKey !== undefined ? ctx.publicKey : await gatePublicKey(env, subtle);
  const note = await openRoyalDeed(new Uint8Array(bytes), request.headers.get(ROYAL_DEED_SIG_HEADER), publicKey, { subtle, now: nowS * 1000 });
  if (!note) return { error: 'deed-signature' };
  const bucket = ctx.bucket ?? env?.SAVES;
  // A save that cannot be read is no answer, never a no: the relay asks again later.
  if (!bucket) return { error: 'saves-closed' };
  const rows = (await db.prepare('SELECT obj FROM realm_characters WHERE player = ?1 AND dead_at IS NULL AND obj IS NOT NULL ORDER BY updated_at DESC LIMIT ?2')
    .bind(note.s, REALM_CHARACTERS_MAX).all())?.results ?? [];
  let unread = false;
  for (const row of rows) {
    let text = null;
    // A bucket that throws leaves the answer unread; a save whose object is missing holds no wagon and is passed by.
    try { text = await realmSaveTextOf(await bucket.get(row.obj)); } catch { unread = true; continue; }
    // The text is searched first, so only a save that names a royal wagon is parsed.
    if (typeof text !== 'string' || !text.includes(ROYAL_MARK)) continue;
    let save = null;
    try { save = JSON.parse(text); } catch { save = null; }
    if (savesHoldRoyal([save])) return { owns: true };
  }
  return unread ? { error: 'save-unread' } : { owns: false };
}
