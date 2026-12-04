// BUNNYFALL (2026-12-03, cavern boss): Vaskarra's receipts (src/net/mine/mineWidowReceipt.js), signed by the relay at
// her kill and verified by the account service.
import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { mintWidowReceipt, readWidowReceipt, verifyWidowReceipt, widowReceiptId, WIDOW_RECEIPT_TTL_S } from '../src/net/mine/mineWidowReceipt.js';
import { _b64url } from '../src/net/identityToken.js';

const NOW = 1_800_000_000, { subtle } = webcrypto;
const kp = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const other = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const kill = { m: 398616, z: 1000, u: 'acct-me-0001', p: 3, d: 5, rich: 1 };
/** A receipt signed by `key` over claims of our own making. */
async function signed(/** @type {any} */ claims, key = kp.privateKey) {
  const body = _b64url.encode(new TextEncoder().encode(JSON.stringify(claims)));
  const sig = new Uint8Array(await subtle.sign({ name: 'Ed25519' }, key, new TextEncoder().encode(`b1.${body}`)));
  return `b1.${body}.${_b64url.encode(sig)}`;
}

test('a receipt round-trips and refuses a forged, expired or foreign one', async () => {
  const r = await mintWidowReceipt(kill, kp.privateKey, { subtle, nowS: NOW });
  assert.ok(r.startsWith('b1.'));
  const claims = { v: 'b1', ...kill, i: NOW, e: NOW + WIDOW_RECEIPT_TTL_S };
  assert.deepEqual(readWidowReceipt(r), { ...claims, signed: true });
  assert.deepEqual(await verifyWidowReceipt(r, kp.publicKey, { subtle, nowS: NOW + 10 }), { ok: true, claims });
  assert.equal(widowReceiptId(claims), '398616:1000:acct-me-0001');
  assert.deepEqual(await verifyWidowReceipt(r, other.publicKey, { subtle, nowS: NOW }), { ok: false, why: 'signature' });
  assert.deepEqual(await verifyWidowReceipt(r, kp.publicKey, { subtle, nowS: NOW + WIDOW_RECEIPT_TTL_S }), { ok: false, why: 'expired' });
  assert.deepEqual(await verifyWidowReceipt(`m1.${r.slice(3)}`, kp.publicKey, { subtle, nowS: NOW }), { ok: false, why: 'version' });
  assert.deepEqual(await verifyWidowReceipt(`${r.split('.').slice(0, 2).join('.')}.`, kp.publicKey, { subtle, nowS: NOW }), { ok: false, why: 'unsigned' });
  const [, body, sig] = r.split('.'), raw = JSON.parse(new TextDecoder().decode(_b64url.decode(body)));
  const forged = `b1.${_b64url.encode(new TextEncoder().encode(JSON.stringify({ ...raw, p: 5 })))}.${sig}`;
  assert.deepEqual(await verifyWidowReceipt(forged, kp.publicKey, { subtle, nowS: NOW }), { ok: false, why: 'signature' });
  // a claim set with anything more, or out of range, is no receipt of hers even when signed
  assert.deepEqual(await verifyWidowReceipt(await signed({ ...claims, mech: 1 }), kp.publicKey, { subtle, nowS: NOW }), { ok: false, why: 'claims' });
  assert.deepEqual(await verifyWidowReceipt(await signed({ ...claims, p: 6 }), kp.publicKey, { subtle, nowS: NOW }), { ok: false, why: 'claims' });
  assert.equal(readWidowReceipt('b1.x'), null);
  await assert.rejects(mintWidowReceipt({ ...kill, u: '~guest' }, kp.privateKey, { subtle, nowS: NOW }));
});
