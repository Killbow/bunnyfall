// Bard tips (decision D-9): server-account/src/tavernTips.js takes the gold from the tipper's realm record and writes a
// post letter carrying it; the bard claims it into their own character (post.js). Runs on every real migration.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite } from './lib/d1Sqlite.mjs';
import { tipBard } from '../server-account/src/tavernTips.js';
import { postBoxOf, claimPost, deletePost } from '../server-account/src/post.js';
import { TIP_DAY_MAX } from '../src/net/tipLaw.js';
import { postHead, unclaimedOf } from '../src/net/postLaw.js';

const NOW = 1_800_000_000;
const LEASE = 'f'.repeat(32);
const TIPPER_CHAR = 'r' + 'a'.repeat(20), BARD_CHAR = 'r' + 'b'.repeat(20);

function fixture({ gold = 100 } = {}) {
  const { db, sqlite } = d1Sqlite();
  const blobs = new Map();
  const bucket = {
    async get(key) { const text = blobs.get(key); return text == null ? null : { arrayBuffer: async () => new TextEncoder().encode(text).buffer, text: async () => text }; },
    async put(key, text) { blobs.set(key, text); },
    async delete(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) blobs.delete(k); },
  };
  for (const [id, handle] of [['tipper', 'Listener'], ['bard', 'Minstrel']]) {
    sqlite.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(id, handle, handle);
  }
  sqlite.prepare("INSERT INTO players (id, guest_name, created_at, last_seen) VALUES ('guest', 'Guest', 1, 1)").run();
  const char = sqlite.prepare('INSERT INTO realm_characters (id, player, name, seq, lease, obj, created_at, updated_at, judged_seq) VALUES (?, ?, ?, 1, ?, ?, 1, 1, 1)');
  for (const [id, p, g] of [[TIPPER_CHAR, 'tipper', gold], [BARD_CHAR, 'bard', 7]]) {
    char.run(id, p, p, LEASE, `save-${id}`);
    blobs.set(`save-${id}`, JSON.stringify({ level: 1, goldPieces: g, items: [] }));
  }
  let n = 0;
  const ctx = { db, bucket, nowS: NOW, rand: (/** @type {Uint8Array} */ a) => { for (let i = 0; i < a.length; i++) a[i] = (n++ * 37 + 11) & 255; return a; } };
  const seqOf = (id) => sqlite.prepare('SELECT seq FROM realm_characters WHERE id = ?').get(id).seq;
  const goldOf = async (id) => {
    const row = sqlite.prepare('SELECT obj FROM realm_characters WHERE id = ?').get(id);
    return JSON.parse(blobs.get(row.obj)).goldPieces;
  };
  const at = (id) => ({ id, lease: LEASE, seq: seqOf(id) });
  const tipper = { id: 'tipper', handle: 'Listener' }, bard = { id: 'bard', handle: 'Minstrel' };
  const tip = (body = {}) => tipBard(ctx, tipper, { character: TIPPER_CHAR, realm: at(TIPPER_CHAR), to: 'bard', gold: 20, rid: 'tip0000000000a', ...body });
  return { ctx, sqlite, tip, goldOf, at, tipper, bard };
}

test('a tip leaves the tipper at once and waits in the bard\'s mailbox; asking again never pays twice', async () => {
  const f = fixture();
  const r = await f.tip();
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.gold, 20);
  assert.equal(await f.goldOf(TIPPER_CHAR), 80);
  assert.equal(await f.goldOf(BARD_CHAR), 7, 'the bard\'s record is not touched by the tip');
  const again = await f.tip({ realm: f.at(TIPPER_CHAR) });
  assert.deepEqual(again, { ok: true, repeat: true, gold: 20 });
  assert.equal(await f.goldOf(TIPPER_CHAR), 80);
  const box = await postBoxOf(f.ctx, f.bard);
  assert.equal(box.post.length, 1);
  assert.equal(box.post[0].gold, 20);
  assert.equal(box.post[0].from, 'Listener');
  assert.equal(box.unclaimed, 1);
  const head = postHead(box.post[0]);
  assert.equal(head?.gold, 20, 'the client law keeps the gold');
  assert.equal(unclaimedOf([head]), 1);
  assert.equal((await deletePost(f.ctx, f.bard, box.post[0].id)).error, 'post-unclaimed', 'unclaimed gold cannot be thrown away');
  const claimed = await claimPost(f.ctx, f.bard, { id: box.post[0].id, character: BARD_CHAR, realm: f.at(BARD_CHAR) });
  assert.equal(claimed.ok, true, JSON.stringify(claimed));
  assert.equal(claimed.gold, 20);
  assert.equal(claimed.item, null);
  assert.equal(await f.goldOf(BARD_CHAR), 27);
  assert.equal((await claimPost(f.ctx, f.bard, { id: box.post[0].id, character: BARD_CHAR, realm: f.at(BARD_CHAR) })).error, 'post-claimed');
  assert.equal(await f.goldOf(BARD_CHAR), 27);
});

test('a tip is refused for an unknown amount, a guest or oneself, an empty purse, and past the daily limit', async () => {
  const f = fixture({ gold: 30 });
  assert.equal((await f.tip({ gold: 21 })).error, 'tip-amount');
  assert.equal((await f.tip({ to: 'tipper' })).error, 'tip-to');
  assert.equal((await f.tip({ to: 'guest' })).error, 'tip-to');
  assert.equal((await f.tip({ to: 'nobody' })).error, 'tip-to');
  assert.equal((await f.tip({ gold: 50 })).error, 'realm-gold');
  assert.equal(await f.goldOf(TIPPER_CHAR), 30, 'a refused tip takes nothing');
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM server_post').get().n, 0);
  const rich = fixture({ gold: 10_000 });
  for (let i = 0; i < TIP_DAY_MAX; i++) { const r = await rich.tip({ gold: 5, rid: `tip${String(i).padStart(11, '0')}`, realm: rich.at(TIPPER_CHAR) }); assert.equal(r.ok, true, `tip ${i}: ${JSON.stringify(r)}`); }
  assert.equal((await rich.tip({ gold: 5, rid: 'tipover0000000', realm: rich.at(TIPPER_CHAR) })).error, 'tip-rate');
  assert.equal(await rich.goldOf(TIPPER_CHAR), 10_000 - 5 * TIP_DAY_MAX);
});

test('the mailbox claims a gold letter into the purse, and refuses to let it go unpaid', async () => {
  const { PostBox } = await import('../src/net/serverPost.js');
  let purse = 0, abandoned = null;
  const answer = { ok: true, data: { id: 'p'.repeat(20), item: null, gold: 20 } };
  const box = new PostBox({
    ioOf: () => ({ fetch: async () => { throw new Error('no network'); }, secret: 's' }),
    character: () => BARD_CHAR,
    realm: { act: async (o) => { o.apply?.(answer); return answer; }, abandon: (why) => { abandoned = why; } },
    pack: { add: () => { throw new Error('no item in this letter'); }, gold: (n) => { purse += n; }, changed: () => {} },
  });
  box._io();
  box.post = [{ id: 'p'.repeat(20), from: 'Listener', subject: 'A tip for your playing', sentAt: 1, read: false, item: null, gold: 20, claimed: false }];
  const r = await box.claim('p'.repeat(20));
  assert.deepEqual(r, { ok: true, item: null, gold: 20 });
  assert.equal(purse, 20);
  assert.equal(abandoned, null);
  assert.equal(box.post[0].claimed, true);
  assert.equal(box.unclaimed, 0);
  // Without a purse to put it in, the claim gives the session up rather than drop gold the record now holds.
  const blind = new PostBox({ ioOf: () => ({ secret: 's' }), character: () => BARD_CHAR,
    realm: { act: async (o) => { o.apply?.(answer); return answer; }, abandon: (why) => { abandoned = why; } }, pack: { add: () => {}, changed: () => {} } });
  blind._io();
  blind.post = [{ id: 'p'.repeat(20), from: 'Listener', subject: 'A tip', sentAt: 1, read: false, item: null, gold: 20, claimed: false }];
  await blind.claim('p'.repeat(20));
  assert.equal(abandoned, 'unknown');
});

test('a tavern tip is paid before the bard is told, and a refused tip tells nobody', async () => {
  const { createTavernSocial, setTipPayer } = await import('../src/trade/tavernSocial.js');
  const entity = { goldPieces: 100 };
  let sent = 0;
  const social = createTavernSocial({ entity: () => entity, online: () => true, peers: () => [], peerPose: () => null, accountOfPeer: () => 'bard',
    myAccount: () => 'tipper', nameOf: () => 'Minstrel', feet: () => [0, 0, 0], indoors: () => true, say: () => {}, sent: () => { sent++; } });
  setTipPayer(null);
  assert.equal((await social.tipBard('peer', 20)).length, 1);
  assert.equal(social.poseField().tg, undefined, 'no payer: no tip is announced');
  const asked = [];
  setTipPayer(async (o) => { asked.push(o); return { ok: false, error: 'tip-rate', text: 'You have tipped as often as you can today.' }; });
  assert.deepEqual(await social.tipBard('peer', 20), ['You have tipped as often as you can today.']);
  assert.equal(social.poseField().tg, undefined, 'a refused tip is not announced');
  setTipPayer(async (o) => { asked.push(o); return { ok: true }; });
  const lines = await social.tipBard('peer', 20);
  assert.match(lines[0], /20/);
  assert.deepEqual(social.poseField(), { tt: 'bard', tn: 1, tg: 20 });
  assert.equal(sent, 1);
  assert.deepEqual(asked, [{ to: 'bard', gold: 20 }, { to: 'bard', gold: 20 }]);
  setTipPayer(null);
});

test('the tip payer reserves the purse, asks again with the same request id, and words a refusal', async () => {
  const { createTipPay } = await import('../src/trade/tipPay.js');
  const rids = [];
  let reserved = 0;
  const door = { tip: async (req) => { rids.push(req.rid); return rids.length < 2 ? { ok: false, error: 'offline' } : { ok: false, error: 'tip-rate' }; } };
  const realm = { act: async (o) => { o.reserve(); await o.call({ id: TIPPER_CHAR, lease: LEASE, seq: 1 }); return o.call({ id: TIPPER_CHAR, lease: LEASE, seq: 1 }); } };
  const pay = createTipPay({ door, realm, wallet: () => ({ pay: (n) => { reserved += n; return () => {}; } }), character: () => TIPPER_CHAR, region: () => 17 });
  const r = await pay({ to: 'bard', gold: 20 });
  assert.equal(reserved, 20);
  assert.equal(rids.length, 2);
  assert.equal(rids[0], rids[1], 'a retry is the same tip');
  assert.equal(r.error, 'tip-rate');
  assert.equal(typeof r.text, 'string');
  assert.ok(r.text.length > 0);
  assert.equal((await createTipPay({ door, realm, wallet: () => ({ pay: () => () => {} }), character: () => null, region: () => 0 })({ to: 'bard', gold: 5 })).error, 'tip-realm');
});
