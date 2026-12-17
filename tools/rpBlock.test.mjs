// Blocks reach the roleplay features (renaissance roleplay audit, RP-PRESENCE D1 and D2): a blocked account's contest
// ask leaves nothing on screen (rp/rolls/rpRolls.js), and the chat log refuses a blocked sender's line, which is what
// the touch effects of an emote now wait for (net/onlineSessionWorld.js onChat).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ChatLog } from '../src/net/chat.js';
import { installRpRolls } from '../src/rp/rolls/rpRolls.js';

const blockingLog = () => {
  const log = new ChatLog();
  log.hears = (sub) => sub !== 'acct-blocked';
  return log;
};
const ask = (sub) => ({ k: 'ask', to: 'me', toName: 'Me', id: 'peer', name: 'Ann', sub, s: 0, ts: 0, at: null });
const localCount = (log) => log.tab('local').messages.length;

test('a blocked account\'s emote line is refused by the chat log, so no touch effect follows', () => {
  const log = blockingLog();
  assert.equal(log.push('local', { id: 'peer', name: 'Ann', text: 'kisses you on the cheek.', me: true, sub: 'acct-blocked' }), null);
  assert.ok(log.push('local', { id: 'peer2', name: 'Bea', text: 'waves.', me: true, sub: 'acct-friend' }));
});

test('a contest ask from a blocked account opens nothing and writes nothing', () => {
  const shared = { online: { id: 'me' }, chatLog: blockingLog() };
  installRpRolls(shared);
  shared.online.onRpr(ask('acct-blocked'));
  assert.equal(localCount(shared.chatLog), 0);
});

test('a contest ask from anyone else is still shown with how to answer', () => {
  const shared = { online: { id: 'me' }, chatLog: blockingLog() };
  installRpRolls(shared);
  shared.online.onRpr(ask('acct-friend'));
  assert.ok(localCount(shared.chatLog) >= 2, `${localCount(shared.chatLog)} lines`);
});

// RP1 D3: the relay puts both account ids on a contest's ask, result and refusal, and a client that blocked either
// side shows nothing (server/src/message/frames/rpr.js, rp/rolls/rpRolls.js onRpr).
import { rprFrame as relayRpr } from '../server/src/message/frames/rpr.js';
import { validRprOut } from '../src/rp/rolls/rollLaw.js';

const fakeRoom = () => {
  const said = [], sent = [];
  const people = new Map([
    ['annA', [{ n: 'ann' }, { id: 'annA', name: 'Ann', sub: 'acct-ann', key: 'interior:m1.a' }]],
    ['beaB', [{ n: 'bea' }, { id: 'beaB', name: 'Bea', sub: 'acct-bea', key: 'interior:m1.a' }]],
  ]);
  return {
    said, sent, people,
    _junk() {}, _spend: () => true, _send: (ws, line) => sent.push([ws.n, JSON.parse(line)]),
    _idFirst: (id) => people.get(id) ?? null,
    async _sayLine(_ws, _a, _ch, frame) { said.push(frame); },
  };
};

test('relay: a contest ask, result and refusal carry both account ids', async () => {
  const room = fakeRoom();
  const [annWs, ann] = room.people.get('annA'), [beaWs, bea] = room.people.get('beaB');
  await relayRpr.call(room, annWs, ann, { k: 'ask', to: 'beaB', s: 0, v: 50, md: 0, ts: 1 });
  assert.equal(room.said[0].k, 'ask');
  assert.equal(room.said[0].sub, 'acct-ann');
  assert.equal(room.said[0].bsub, 'acct-bea');
  await relayRpr.call(room, beaWs, bea, { k: 'ans', to: 'annA', ok: true, v: 40, md: 0 });
  const res = room.said[1];
  assert.equal(res.k, 'res');
  assert.equal(res.sub, 'acct-ann');
  assert.equal(res.bsub, 'acct-bea');
  const out = validRprOut(res);
  assert.equal(out.sub, 'acct-ann');
  assert.equal(out.bsub, 'acct-bea');
  await relayRpr.call(room, annWs, ann, { k: 'ask', to: 'beaB', s: 0, v: 50, md: 0, ts: 1 });
  await relayRpr.call(room, beaWs, bea, { k: 'ans', to: 'annA', ok: false });
  const no = room.sent.find(([, f]) => f.k === 'no')[1];
  assert.equal(validRprOut(no).sub, 'acct-bea');
});

const result = (sub, bsub) => validRprOut({ k: 'res', at: 1, id: 'peer1', name: 'Ann', s: 0, v: 50, md: 0, r: 10,
  bid: 'peer2', bname: 'Bea', ts: 1, bv: 40, bmd: 0, br: 90, sub, bsub });

test('client: a contest result naming a blocked account on either side writes nothing', () => {
  for (const [sub, bsub] of [['acct-blocked', 'acct-friend'], ['acct-friend', 'acct-blocked']]) {
    const shared = { online: { id: 'peer2' }, chatLog: blockingLog() };
    installRpRolls(shared);
    shared.online.onRpr(result(sub, bsub));
    assert.equal(localCount(shared.chatLog), 0, `${sub}/${bsub}`);
  }
  const shared = { online: { id: 'peer2' }, chatLog: blockingLog() };
  installRpRolls(shared);
  shared.online.onRpr(result('acct-friend', 'acct-other'));
  assert.equal(localCount(shared.chatLog), 1);
});

test('client: an onlooker who blocked the one asked sees no ask line; a blocked refusal leaves no note', () => {
  const shared = { online: { id: 'meme' }, chatLog: blockingLog(), peersNear: () => [], player: null };
  installRpRolls(shared);
  shared.online.onRpr(validRprOut({ k: 'ask', id: 'meme', name: 'Me', to: 'peer9', toName: 'Zed', s: 0, ts: 0, sub: 'acct-me', bsub: 'acct-blocked' }));
  shared.online.onRpr(validRprOut({ k: 'no', id: 'peer9', name: 'Zed', sub: 'acct-blocked' }));
  assert.equal(localCount(shared.chatLog), 0);
});
