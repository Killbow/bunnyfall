// BUNNYFALL (2026-12-03, cavern boss): Vaskarra's rewards at the account service (server-account/src/mineWidow.js): her
// ore by the claimer's rank, mining XP, and now and then a mech part, paid once per account per kill.
import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import { mintWidowReceipt } from '../src/net/mine/mineWidowReceipt.js';
import { claimMineWidow, widowOreOf, WIDOW_ORE_BASE, WIDOW_ORE_PER_PART, WIDOW_MECH_CHANCE } from '../server-account/src/mineWidow.js';
import { mineRichOre } from '../src/net/mine/mineDepthOres.js';
import { PROF_XP_MAX, xpForRank } from '../src/net/professionLaw.js';

const NOW = 1_800_000_000, CHAR = 'char-0001', CHAR2 = 'char-0002', ME = 'acct-me-0001', { subtle } = webcrypto;
const kp = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const env = { PROFESSIONS_OPEN: 'on' }, player = { id: ME, handle: 'Miner' };
const kill = (/** @type {any} */ o = {}) => mintWidowReceipt({ m: 398616, z: 1000, u: ME, p: 2, d: 5, rich: 0, ...o }, kp.privateKey, { subtle, nowS: NOW });
// the service's own random helper fills a buffer (server-account/src/index.js: ctx.rand = (b) => crypto.getRandomValues(b));
// this one fills it with the smallest 32-bit word at or above the given fraction of the range
const fills = (/** @type {number} */ f) => (/** @type {Uint32Array} */ b) => { b.fill(Math.ceil(f * 4294967296)); return b; };
function rig(rand = fills(0.5)) {
  const { db, sqlite } = d1Sqlite();
  seedPlayer(sqlite, ME, 'Miner');
  return { db, sqlite, ctx: { db, nowS: NOW, subtle, rand } };
}
const rankAt = (/** @type {any} */ sqlite, /** @type {number} */ rank, ch = CHAR) => sqlite.prepare("INSERT INTO prof_tracks (player, char_id, profession, xp, updated_at) VALUES (?, ?, 'mining', ?, 1)").run(ME, ch, Math.min(PROF_XP_MAX, xpForRank(rank)));

test('paid once per account per kill, into the character who claims it', async () => {
  const { sqlite, ctx } = rig(), r = await kill();
  const a = await claimMineWidow(ctx, player, env, { receipt: r, character: CHAR }, kp.publicKey);
  assert.equal(a.paid, WIDOW_ORE_BASE + 2 * WIDOW_ORE_PER_PART);
  assert.equal(a.ore, 'metal:iron');
  assert.ok(a.xp > 0);
  assert.equal(sqlite.prepare("SELECT qty FROM prof_stores WHERE player = ? AND char_id = ? AND material = 'metal:iron' AND origin = 'own'").get(ME, CHAR).qty, a.paid);
  assert.equal(sqlite.prepare("SELECT xp FROM prof_tracks WHERE player = ? AND char_id = ? AND profession = 'mining'").get(ME, CHAR).xp, a.xp);
  assert.deepEqual(await claimMineWidow(ctx, player, env, { receipt: r, character: CHAR }, kp.publicKey), { paid: 0, why: 'claimed' });
  // another of the account's characters cannot claim the same kill, even with a fresh receipt for it
  assert.deepEqual(await claimMineWidow(ctx, player, env, { receipt: await kill(), character: CHAR2 }, kp.publicKey), { paid: 0, why: 'claimed' });
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM mine_widow_kills').get().n, 1);
  // another kill (the next reset) pays again
  assert.equal((await claimMineWidow(ctx, player, env, { receipt: await kill({ z: 1002 }), character: CHAR }, kp.publicKey)).paid > 0, true);
});

test('a beginner is paid the best ore their rank opens, a master the den\'s best', () => {
  assert.equal(widowOreOf(0, 5, null), 'metal:iron');
  assert.equal(widowOreOf(30, 5, null), 'metal:silver');
  assert.equal(widowOreOf(100, 5, null), 'metal:platinum');
  assert.equal(widowOreOf(100, 5, 'ore:adamantium'), 'ore:adamantium');
  assert.equal(widowOreOf(60, 5, 'ore:adamantium'), 'metal:platinum');
  assert.equal(widowOreOf(100, 1, null), 'metal:iron');   // capped by the den's depth table
});

test('the claim pays the rich mine\'s own ore to a master, doubled', async () => {
  const { sqlite, ctx } = rig();
  rankAt(sqlite, 100);
  const a = await claimMineWidow(ctx, player, env, { receipt: await kill({ rich: 1 }), character: CHAR }, kp.publicKey);
  assert.equal(a.ore, mineRichOre(398616, 1000));
  assert.equal(a.paid, 2 * (WIDOW_ORE_BASE + 2 * WIDOW_ORE_PER_PART));
});

test('the mech part is the service\'s own roll: a receipt cannot ask for one', async () => {
  assert.equal(WIDOW_MECH_CHANCE, 0.08);
  const lucky = rig(fills(WIDOW_MECH_CHANCE - 0.001)), plain = rig(fills(WIDOW_MECH_CHANCE));
  const a = await claimMineWidow(lucky.ctx, player, env, { receipt: await kill(), character: CHAR }, kp.publicKey);
  assert.equal(a.mech, 1);
  assert.equal(lucky.sqlite.prepare('SELECT parts FROM mine_mech_parts WHERE player = ? AND char_id = ?').get(ME, CHAR).parts, 1);
  assert.equal((await claimMineWidow(lucky.ctx, player, env, { receipt: await kill(), character: CHAR }, kp.publicKey)).paid, 0);
  assert.equal(lucky.sqlite.prepare('SELECT parts FROM mine_mech_parts WHERE player = ? AND char_id = ?').get(ME, CHAR).parts, 1);
  const b = await claimMineWidow(plain.ctx, player, env, { receipt: await kill(), character: CHAR }, kp.publicKey);
  assert.equal(b.mech, 0);
  assert.equal(plain.sqlite.prepare('SELECT parts FROM mine_mech_parts WHERE player = ?').get(ME), undefined);
});

test('the claim pays with the service\'s real random helper (the live crash: it was called with no buffer)', async () => {
  const { ctx } = rig((/** @type {Uint32Array} */ b) => webcrypto.getRandomValues(b));
  const a = await claimMineWidow(ctx, player, env, { receipt: await kill(), character: CHAR }, kp.publicKey);
  assert.ok(a.paid > 0);
  assert.ok(a.mech === 0 || a.mech === 1);
});

test('a guest and a stranger\'s receipt are refused', async () => {
  const { ctx } = rig();
  assert.deepEqual(await claimMineWidow(ctx, { id: ME }, env, { receipt: await kill(), character: CHAR }, kp.publicKey), { error: 'prof-need-account' });
  assert.deepEqual(await claimMineWidow(ctx, player, env, { receipt: await kill({ u: 'acct-them-0002' }), character: CHAR }, kp.publicKey), { error: 'not-yours' });
  assert.deepEqual(await claimMineWidow(ctx, player, env, { receipt: 'b1.junk', character: CHAR }, kp.publicKey), { error: 'receipt', why: 'shape' });
  assert.deepEqual(await claimMineWidow(ctx, player, env, { receipt: await kill(), character: CHAR }, null), { error: 'no-gate-key' });
});
