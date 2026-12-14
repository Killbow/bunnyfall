// Storyforge adventure rooms (src/net/storyforge/adventureRoom.js): the key law, the admission check, and the relay
// entry refusing every adv: key until the rooms are live, while every other room key reaches its room as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { advRoomKey, isAdvRoom, advRunOfRoom, advRoomOpen, advAdmitRefusal } from '../src/net/storyforge/adventureRoom.js';
import entry from '../server/src/worker/entry.js';

const RUN = '0123456789abcdef';

test('a run key is adv: and 16 hex digits, nothing else', () => {
  assert.equal(advRoomKey(RUN), `adv:${RUN}`);
  assert.equal(advRoomKey('nope'), null);
  assert.ok(isAdvRoom(`adv:${RUN}`));
  for (const k of ['adv:', 'adv:0123', `adv:${RUN}0`, `adv:${RUN.toUpperCase()}`, `adv:${RUN}/x`, 'adv:../dungeon:1', null]) assert.ok(!isAdvRoom(k), String(k));
  assert.equal(advRunOfRoom(`adv:${RUN}`), RUN);
  assert.equal(advRunOfRoom('eg:0123456789abcdef'), null);
});

test('rooms open only when live, and then only for well-formed keys', () => {
  assert.equal(advRoomOpen(`adv:${RUN}`), false, 'not live yet');
  assert.equal(advRoomOpen(`adv:${RUN}`, true), true);
  assert.equal(advRoomOpen('adv:bad', true), false);
});

test('an admission order lets in only its own account, into its own run', () => {
  const key = `adv:${RUN}`;
  const claims = { o: 'advadmit', s: 'acct-1', ar: RUN };
  assert.equal(advAdmitRefusal(claims, { sub: 'acct-1', key }), null);
  assert.equal(advAdmitRefusal(claims, { sub: 'acct-2', key }), 'not-yours');
  assert.equal(advAdmitRefusal({ ...claims, ar: 'ffffffffffffffff' }, { sub: 'acct-1', key }), 'another-run');
  assert.equal(advAdmitRefusal({ ...claims, o: 'egadmit' }, { sub: 'acct-1', key }), 'not-an-admission');
  assert.equal(advAdmitRefusal(claims, { sub: 'acct-1', key: 'dungeon:5' }), 'no-such-room');
  assert.equal(advAdmitRefusal(claims, { sub: '', key }), 'not-yours');
  assert.equal(advAdmitRefusal(null, { sub: 'acct-1', key }), 'not-an-admission');
});

// A stand-in for the ROOMS namespace: records which room each request reached.
const fakeRooms = () => {
  const reached = [];
  return {
    reached,
    idFromName: (name) => name,
    get: (id) => ({ fetch: async () => { reached.push(id); return new Response('room'); } }),
  };
};

test('the relay refuses every adv: key while the rooms are not live', async () => {
  const ROOMS = fakeRooms();
  for (const key of [`adv:${RUN}`, 'adv:junk']) {
    const res = await entry.fetch(new Request(`https://relay.test/room/${key}`, { headers: { Upgrade: 'websocket' } }), { ROOMS });
    assert.equal(res.status, 404, key);
  }
  assert.deepEqual(ROOMS.reached, []);
});

test('other room keys reach their room as before', async () => {
  const ROOMS = fakeRooms();
  const res = await entry.fetch(new Request('https://relay.test/room/story:x', { headers: { Upgrade: 'websocket' } }), { ROOMS });
  assert.equal(res.status, 200);
  assert.deepEqual(ROOMS.reached, ['story:x']);
});
