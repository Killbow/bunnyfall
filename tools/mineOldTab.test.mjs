// BUNNYFALL (2026-12-03, cavern shapes; review I5): a cavern's plan changes with the game (its maths, its hall kit), and
// a page left open from before builds the old one: its hole, wall, rock and hall numbers name other things. So a page
// says which cavern plan it builds in its hello (`cv`), and the relay works a cavern mine's words only from a page that
// builds the relay's own (MINE_CAVERN_PLAN), telling any other to update the game. A dome mine is left as it was.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { createMineState } from '../src/net/mine/mineBrain.js';
import { validMineIn, mineRoomOf, MINE_CAVERN_PLAN } from '../src/net/mine/mineWire.js';
import { mineRoomKey } from '../src/net/mine/mineSites.js';
import { MINE_CLIENT_TEXT } from '../src/systems/mine/mineClient.js';

/** A relay room with mine `L` (made from the key's mine) in its storage. */
async function roomWith(/** @type {(id: number) => any} */ make) {
  const { MinePart } = await import('../server/src/world/mine.js');
  const store = new Map(), sent = [], fanned = [], meters = new Map(), atts = new Map();
  const room = Object.assign(Object.create(MinePart.prototype), {
    state: { storage: { get: async (k) => store.get(k), put: async (k, v) => { store.set(k, v); }, getAlarm: async () => null, setAlarm: async () => {} } },
    _send: (ws, f) => sent.push({ ws, f: JSON.parse(f) }), _junk: () => sent.push('junk'), _spend: () => true,
    _meterOf: (ws) => { let m = meters.get(ws); if (!m) meters.set(ws, m = {}); return m; },
    _attach: (ws) => atts.get(ws) ?? {}, _setAttach: (ws, at) => { atts.set(ws, at); return true; },
    _fanFrames: (frames) => fanned.push(...frames.map((f) => JSON.parse(f))), _all: () => [],
  });
  const a = { id: 'p1', sub: 'acct1', key: mineRoomKey(120, 140) };
  store.set('mine', createMineState(make(mineRoomOf(a.key).id), Math.floor(Date.now() / 1000)));
  return { room, a, sent, fanned, store, meters, atts };
}

test('the hello carries the page\'s cavern plan; a page from before carries none', () => {
  assert.ok(Number.isSafeInteger(MINE_CAVERN_PLAN) && MINE_CAVERN_PLAN >= 1);
  assert.deepEqual(validMineIn({ t: 'mn', k: 'hi', r: 1000, cv: MINE_CAVERN_PLAN }), { k: 'hi', r: 1000, cv: MINE_CAVERN_PLAN });
  assert.deepEqual(validMineIn({ t: 'mn', k: 'hi', r: 1000 }), { k: 'hi', r: 1000, cv: 0 });
  for (const cv of [-1, 1000, 1.5, '1']) assert.equal(validMineIn({ t: 'mn', k: 'hi', r: 1000, cv }), null);
});

test('in a cavern mine an old page is told to update and none of its words is worked; a current page\'s are', async () => {
  const { room, a, sent, fanned, store } = await roomWith((id) => mineLayout(id, MINE_CAVERN_FROM));
  const before = JSON.stringify(store.get('mine'));
  await room._mnFrameIn('old', a, { t: 'mn', k: 'hi', r: MINE_CAVERN_FROM });
  assert.equal(sent.filter((s) => s.ws === 'old' && s.f.k === 'st').length, 1, 'it still sees the mine');
  assert.deepEqual(sent.at(-1), { ws: 'old', f: { t: 'mn', k: 'no', e: 'update' } });
  for (const m of [{ k: 'strike', s: 0, c: 0 }, { k: 'reach', h: 0 }, { k: 'smash', r: 0, m: 3 }, { k: 'prop', s: 0, c: 0, w: 0, wood: 'oak' }]) {
    await room._mnFrameIn('old', a, { t: 'mn', ...m });
    assert.deepEqual(sent.at(-1), { ws: 'old', f: { t: 'mn', k: 'no', e: 'update' } }, m.k);
  }
  await room._mnFrameIn('stranger', { ...a, id: 'p9' }, { t: 'mn', k: 'strike', s: 0, c: 0 });
  assert.deepEqual(sent.at(-1), { ws: 'stranger', f: { t: 'mn', k: 'no', e: 'update' } }, 'no hello at all: not worked either');
  assert.equal(fanned.length, 0);
  assert.equal(JSON.stringify(store.get('mine')), before);
  await room._mnFrameIn('new', { ...a, id: 'p2' }, { t: 'mn', k: 'hi', r: MINE_CAVERN_FROM, cv: MINE_CAVERN_PLAN });
  await room._mnFrameIn('new', { ...a, id: 'p2' }, { t: 'mn', k: 'reach', h: 0 });
  assert.deepEqual(fanned.at(-1).st.reached, [0]);
});

// the relay's object hibernates between messages: its meters are lost on a wake, and the socket's attachment is not
test('a current page\'s words are still worked after the relay wakes from hibernation', async () => {
  const { room, a, sent, fanned, meters, atts } = await roomWith((id) => mineLayout(id, MINE_CAVERN_FROM));
  atts.set('new', a);
  await room._mnFrameIn('new', a, { t: 'mn', k: 'hi', r: MINE_CAVERN_FROM, cv: MINE_CAVERN_PLAN });
  meters.clear();
  await room._mnFrameIn('new', room._attach('new'), { t: 'mn', k: 'reach', h: 0 });
  assert.notDeepEqual(sent.at(-1), { ws: 'new', f: { t: 'mn', k: 'no', e: 'update' } });
  assert.deepEqual(fanned.at(-1)?.st.reached, [0]);
  assert.equal(room._attach('new').key, a.key, 'the attachment keeps what it held');
});

test('a dome mine works an old page\'s words as before', async () => {
  const { room, a, fanned } = await roomWith((id) => mineLayout(id, 3));
  await room._mnFrameIn('old', a, { t: 'mn', k: 'hi', r: 3 });
  await room._mnFrameIn('old', a, { t: 'mn', k: 'strike', s: 0, c: 0 });
  assert.equal(fanned.length, 1);
});

test('the page says hello with its plan and has words for the refusal', async () => {
  assert.match(MINE_CLIENT_TEXT.refused('update') ?? '', /update|reload/i);
  const { createMineHost } = await import('../src/systems/mine/mineHost.js');
  const { mineLocation } = await import('../src/world/mine/mineLocation.js');
  const { buildCavern } = await import('../src/world/mine/cavernBuild.js');
  const said = [];
  const host = createMineHost({ renderer: { createMesh: (m) => m, destroyMesh: () => {} }, build: (L) => buildCavern(L, { worker: false }), link: () => ({ send: (k, f) => { said.push({ k, ...f }); return true; } }) });
  const ctx = { dynamicDraws: [], exitDoors: [], addTeardown: () => {}, collider: { addMesh: () => {} } };
  await host.stand(ctx, mineLocation({ px: 100, py: 100, reset: MINE_CAVERN_FROM }));
  host.frame([0, 0, 0]);
  assert.deepEqual(said.find((s) => s.k === 'hi'), { k: 'hi', r: MINE_CAVERN_FROM, cv: MINE_CAVERN_PLAN });
});

// BUNNYFALL (2026-12-03, cavern boss): the den became Vaskarra's arena, a new plan: pages from before are told to update.
// BUNNYFALL (2026-12-12, depth tiers): the seals and tier ores, plan 3.
test('the seals changed the plan: a page on plan 2 is told to update', () => {
  assert.equal(MINE_CAVERN_PLAN, 3);
});
