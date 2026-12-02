// @ts-check
// One D1 batch holds the fall's row and the credit, and the credit runs only when this claim's insert wrote the row,
// so a second claim, a second browser or a retry takes nothing.

import { verifyEngineReceipt } from '../../src/net/engineFall/engineReceipt.js';
import { engineCinders, EF_HEART_CHANCE } from '../../src/net/engineFall/engineFallLaw.js';

export const ENGINE_CID_RE = /^[0-9a-f]{16}$/;

const int = (v) => (Number.isSafeInteger(Number(v)) ? Number(v) : 0);

/** @param {{ db: any }} ctx @param {string} playerId */
export async function engineCindersOf({ db }, playerId) {
  const r = await db.prepare('SELECT cinders, hearts FROM engine_cinders WHERE account = ?1').bind(playerId).first();
  return { cinders: int(r?.cinders), hearts: int(r?.hearts) };
}

/** The Heart Cinder die: the server's own randomness, nothing the receipt carries. */
const heartRoll = (/** @type {(b: Uint8Array) => Uint8Array} */ rand) => {
  const b = rand(new Uint8Array(4));
  return new DataView(b.buffer, b.byteOffset, 4).getUint32(0) / 2 ** 32 < EF_HEART_CHANCE;
};

/** @param {{ db: any, nowS: number, subtle: SubtleCrypto, rand: (b: Uint8Array) => Uint8Array }} ctx
 *  @param {{ id: string, handle?: string|null }} player
 *  @param {{ receipt: unknown, cid?: unknown }} body
 *  @param {CryptoKey|null} publicKey */
export async function claimEngine({ db, nowS, subtle, rand }, player, { receipt, cid = null }, publicKey) {
  if (!publicKey) return { error: 'no-gate-key' };
  const v = await verifyEngineReceipt(receipt, publicKey, { subtle, nowS });
  if (!v.ok) return { error: 'receipt', why: v.why };
  const c = v.claims;
  if (c.s !== player.id) return { error: 'not-yours' };
  if (!player.handle) return { ok: false, why: 'guest', cinders: 0, hearts: 0 };
  const mine = typeof cid === 'string' && ENGINE_CID_RE.test(cid) ? cid : null;
  const heart = c.b === 1 && heartRoll(rand) ? 1 : 0;
  const pay = engineCinders({ waves: c.w, boss: c.b === 1 });
  const res = await db.batch([
    db.prepare('INSERT OR IGNORE INTO engine_falls (n, account, cid, waves, boss, heart, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
      .bind(c.n, player.id, mine, c.w, c.b, heart, nowS),
    // changes() counts the insert just above: 1 only when it wrote the row.
    db.prepare(
      `INSERT INTO engine_cinders (account, cinders, hearts) SELECT ?1, ?2, ?3 WHERE changes() > 0
       ON CONFLICT (account) DO UPDATE SET cinders = cinders + excluded.cinders, hearts = hearts + excluded.hearts`,
    ).bind(player.id, pay, heart),
    db.prepare('SELECT cid, heart FROM engine_falls WHERE n = ?1 AND account = ?2').bind(c.n, player.id),
    db.prepare('SELECT cinders, hearts FROM engine_cinders WHERE account = ?1').bind(player.id),
  ]);
  const bal = res[3]?.results?.[0];
  const cinders = int(bal?.cinders), hearts = int(bal?.hearts);
  if (Number(res[0]?.meta?.changes ?? 0) > 0) return { ok: true, cinders, hearts, heart: heart === 1 };
  const row = res[2]?.results?.[0];
  return { ok: false, why: 'claimed', cinders, hearts, own: mine != null && row?.cid === mine, heart: row?.heart === 1 };
}
