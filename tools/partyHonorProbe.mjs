import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tallySkill } from '../src/characters/skills.js';
import { validPartyPose, validSocialFrame } from '../src/net/wire.js';
import { HONOR_AFK_MS, HONOR_BEAT_MS, HONOR_POINT_MS, HONOR_POINTS_DAY_MAX, HONOR_DAY_MS, honorSkillMultiplier } from '../src/party/honorLaw.js';
import { updatePartyHonor, withHonorCredit } from '../server/src/social/honor.js';

const party = { id: 'party1', members: ['first', 'second', 'third'] };

function fixture() {
  const attachments = new Map(party.members.map((acct) => [acct, { acct, party: party.id }]));
  const frames = new Map();
  const room = {
    _recs: new Map(party.members.map((acct) => [acct, { party: party.id }])),
    _attach: (ws) => attachments.get(ws),
    _speaker: (acct) => attachments.has(acct) ? acct : null,
    _setAttach: (ws, a) => attachments.set(ws, a),
    _putAcct: async (acct, rec) => room._recs.set(acct, rec),
    _send: (ws, raw) => frames.set(ws, validSocialFrame(JSON.parse(raw))),
  };
  const beat = (acct, now, { roomKey = 'dungeon:m1', layer = 1, x = 0, action = 0, active = true } = {}) => {
    const pose = validPartyPose({
      px: 0, py: 0, h: 20, hm: 20, f: 20, fm: 20, m: 20, mm: 20, ly: layer,
      ...(active ? { hr: roomKey, ho: [x, 0, 0, 0, 0, action, 0, 0] } : {}),
    });
    return updatePartyHonor(room, acct, party, pose, now);
  };
  return { beat, room, frames, attachments };
}

test('pays one Honor per ten eligible minutes regardless of party size', async () => {
  const { beat, room, frames } = fixture();
  for (let t = 0; t <= HONOR_POINT_MS + HONOR_BEAT_MS; t += HONOR_BEAT_MS) {
    await beat('second', t, { x: 10, action: t });
    await beat('third', t, { x: 25, action: t });
    await beat('first', t, { action: t });
    if (t < HONOR_POINT_MS) assert.equal(room._recs.get('first').honor ?? 0, 0);
  }
  assert.equal(room._recs.get('first').honor, 1);
  assert.deepEqual(frames.get('first').nearby, ['second', 'third']);
});

test('checks the 30-meter limit, outdoor units, scene, and layer', async () => {
  const { beat, frames } = fixture();
  await beat('second', 0, { x: 30.01 });
  await beat('third', 0, { x: 1, layer: 2 });
  await beat('first', 0);
  assert.deepEqual(frames.get('first').nearby, []);
  await beat('second', 5_000, { x: 30 });
  await beat('third', 5_000, { x: 1, roomKey: 'dungeon:m2' });
  await beat('first', 5_000);
  assert.deepEqual(frames.get('first').nearby, ['second']);
  await beat('second', 10_000, { x: 1_200, roomKey: 'world:1,0' });
  await beat('third', 10_000, { x: 1_201, roomKey: 'world:0,0' });
  await beat('first', 10_000, { roomKey: 'world:0,0' });
  assert.deepEqual(frames.get('first').nearby, ['second']);
});

test('ignores AFK and stale teammates and carries forward earned time', async () => {
  const { beat, room, frames, attachments } = fixture();
  for (let t = 0; t <= HONOR_AFK_MS; t += HONOR_BEAT_MS) {
    await beat('second', t);
    await beat('first', t, { action: t });
  }
  assert.deepEqual(frames.get('first').nearby, []);
  const saved = room._recs.get('first').honorMs;
  assert.equal(saved, HONOR_AFK_MS - HONOR_BEAT_MS);
  await beat('second', HONOR_AFK_MS + HONOR_BEAT_MS, { action: 1 });
  await beat('first', HONOR_AFK_MS + HONOR_BEAT_MS, { action: 1 });
  assert.deepEqual(frames.get('first').nearby, ['second']);
  await beat('first', HONOR_AFK_MS + 3 * HONOR_BEAT_MS, { action: 2 });
  assert.deepEqual(frames.get('first').nearby, []);
  attachments.delete('second');
  await beat('first', HONOR_AFK_MS + 4 * HONOR_BEAT_MS, { active: false });
  assert.equal(room._recs.get('first').honorMs, saved);
  assert.deepEqual(withHonorCredit(room._recs.get('first'), HONOR_POINT_MS - saved), { party: party.id, honor: 1, honorMs: 0, honorDay: 0, honorDayN: 1 });
});

test('credits at most HONOR_POINTS_DAY_MAX points a day and never lowers the balance (WP-31)', () => {
  const day = 19_000 * HONOR_DAY_MS;
  let rec = { honor: 7, honorMs: 1_000 };
  for (let k = 0; k < HONOR_POINTS_DAY_MAX + 10; k++) rec = withHonorCredit(rec, HONOR_POINT_MS, day + k * 1_000);
  assert.equal(rec.honor, 7 + HONOR_POINTS_DAY_MAX);
  assert.equal(rec.honorMs, 1_000);
  rec = withHonorCredit(rec, HONOR_POINT_MS, day + HONOR_DAY_MS);
  assert.equal(rec.honor, 8 + HONOR_POINTS_DAY_MAX);
  assert.equal(rec.honorDayN, 1);
});

test('the hub sends its own capped skill multiplier (WP-31)', async () => {
  const { beat, frames } = fixture();
  await beat('second', 0, { x: 10 });
  await beat('third', 0, { x: 20 });
  await beat('first', 0);
  assert.deepEqual(frames.get('first').nearby, ['second', 'third']);
  assert.equal(frames.get('first').m, 2);
});

test('adds 50% base skill XP for each eligible teammate, two at most, in whole uses', () => {
  const entity = { skillUses: [0] };
  tallySkill(entity, 0);
  entity._honorSkillMultiplier = () => honorSkillMultiplier(1);
  tallySkill(entity, 0);
  assert.equal(entity.skillUses[0], 2);
  assert.equal(entity.skillUseFrac[0], 0.5);
  entity._honorSkillMultiplier = () => honorSkillMultiplier(2);
  tallySkill(entity, 0, 3);
  assert.equal(entity.skillUses[0], 8);
  entity._honorSkillMultiplier = () => honorSkillMultiplier(7);
  tallySkill(entity, 0, 10);
  assert.equal(honorSkillMultiplier(7), 2);
  assert.equal(entity.skillUses[0], 28);
});

test('Honor Shop purchases deduct the listed price once and bind the proof to the buyer', async () => {
  const { honorAvailable } = await import('../src/homes/honorShopLaw.js');
  const { verifyHonorProof } = await import('../src/net/honorShopProof.js');
  const { buyHonorReward } = await import('../server/src/social/honorShop.js');
  const { privateKey, publicKey } = await globalThis.crypto.subtle.generateKey('Ed25519', false, ['sign', 'verify']);
  const { room } = fixture();
  room._receiptKeyOf = async () => privateKey;
  room._sayTo = () => {};
  room._recs.set('first', { honor: 30 });
  const bought = await Promise.all([
    buyHonorReward(room, 'first', 'wayfarer-lantern'),
    buyHonorReward(room, 'first', 'wayfarer-lantern'),
  ]);
  assert.deepEqual(bought, [null, null]);
  const account = room._recs.get('first');
  const proof = account.honorUnlocks['wayfarer-lantern'];
  assert.equal(honorAvailable(account.honor, account.honorUnlocks), 14);
  assert.equal(await buyHonorReward(room, 'first', 'party-map-table'), 'you need more Honor');
  assert.equal(await verifyHonorProof(publicKey, 'first', 'wayfarer-lantern', proof), true);
  assert.equal(await verifyHonorProof(publicKey, 'second', 'wayfarer-lantern', proof), false);
  assert.equal(await verifyHonorProof(publicKey, 'first', 'party-map-table', proof), false);
});

test('the lantern checks that the furnishing still exists before a trip', async () => {
  const { createHonorLantern } = await import('../src/homes/honorShopWorld.js');
  const { HONOR_LANTERN_ARCHIVE } = await import('../src/homes/honorShopLaw.js');
  const db = new Map();
  const storage = { getItem: (key) => db.get(key), setItem: (key, value) => db.set(key, value), removeItem: (key) => db.delete(key) };
  let pieces = [{ flat: [HONOR_LANTERN_ARCHIVE, 0] }];
  let trips = 0, accept;
  const lantern = createHonorLantern({
    storage: () => storage, account: () => 'first', town: () => ({ px: 20, py: 30, name: 'Menevia' }),
    list: async () => ({ ok: true, data: { pieces } }), refuse: () => null, travel: () => { trips++; },
    say: () => {}, ask: (_rows, yes) => { accept = yes; },
  });
  lantern.bind({ mapId: 1, buildingKey: 20 });
  assert.equal(lantern.mark().town, 'Menevia');
  await lantern.go();
  await accept();
  assert.equal(trips, 1);
  pieces = [];
  await lantern.go();
  await accept();
  assert.equal(lantern.mark(), null);
  assert.equal(trips, 1);
});
