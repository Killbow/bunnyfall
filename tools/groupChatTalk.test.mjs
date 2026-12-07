import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnlineSession } from '../src/net/online.js';
import { createGroupTyping } from '../src/net/talk/groupTyping.js';
import { parseClient, SOCIAL_ROOM } from '../src/net/wire.js';
import { chatFrame, chatTypingFrame } from '../server/src/message/frames/chat.js';
import { ChatLinesPart } from '../server/src/social/chatLines.js';

const speaker = { id: 'alice', name: 'Alice', sub: 'account-a', acct: 'account-a', key: SOCIAL_ROOM, party: 'party-a', gi: 'g0000000001' };
const parse = (m) => parseClient(JSON.stringify(m), { hasHello: true });

function relay() {
  const delivered = [];
  const ws = {};
  const room = {
    _metrics: { c: { chats: 0 } }, _dead: new Set(), _gone: new Set(),
    _attach: () => speaker, _spend: () => true,
    _livingParty: async () => ({ members: [speaker.acct, 'party-friend'] }),
    _socketsOf: (acct) => acct === speaker.acct ? [ws] : [acct],
    _byGuild: () => new Map([[speaker.gi, [ws, 'guild-friend']], ['g0000000002', ['outsider']]]),
    _sayLine: ChatLinesPart.prototype._sayLine,
    _stamped: async (_ws, _a, _ch, frame) => ({ ...frame, sg: 'stamp' }),
    _send: (target, line) => delivered.push([target, JSON.parse(line)]),
  };
  return { room, ws, delivered };
}

test('typing uses the verified group route and carries no draft or client-supplied identity', async () => {
  for (const [ch, target, group] of [['party', 'party-friend', speaker.party], ['guild', 'guild-friend', speaker.gi]]) {
    const { room, ws, delivered } = relay();
    for (const on of [true, false]) {
      const incoming = parse({ t: 'chatTyping', ch, on, text: 'private draft', id: 'spoof', group: 'outsider' });
      assert.deepEqual(incoming, { t: 'chatTyping', ch, on });
      await chatTypingFrame.call(room, ws, speaker, incoming);
      assert.equal(delivered.length, 1);
      const [[recipient, frame]] = delivered.splice(0);
      assert.equal(recipient, target);
      assert.deepEqual(frame, { t: 'chatTyping', id: speaker.id, name: speaker.name, sub: speaker.sub, ch, group, on, at: frame.at });
    }
    await chatTypingFrame.call(room, ws, { ...speaker, key: 'world:0,0' }, { ch, on: true });
    await chatTypingFrame.call(room, ws, { ...speaker, mu: Date.now() }, { ch, on: true });
    await chatTypingFrame.call(room, ws, { ...speaker, party: null, gi: null }, { ch, on: true });
    assert.deepEqual(delivered, []);
  }
  assert.ok(parse({ t: 'chatTyping', ch: 'whisper', on: true }).error);
  assert.ok(parse({ t: 'chatTyping', ch: 'party', on: 1 }).error);
});

test('old relays get ordinary group chat without typing frames or voice metadata', () => {
  const session = new OnlineSession({ id: speaker.id });
  session.room = SOCIAL_ROOM;
  session.chanOk = true;
  const messages = [];
  session._send = (frame) => { messages.push(frame); return true; };
  session.talkOut = () => ({ vo: 123 });
  assert.equal(session.sendChatTyping('party', true), false);
  assert.equal(session.sendChat('Hello', { ch: 'party' }), true);
  assert.deepEqual(messages.splice(0), [{ t: 'chat', ch: 'party', text: 'Hello' }]);
  session.groupTalkOk = true;
  assert.equal(session.sendChatTyping('party', true), true);
  assert.equal(session.sendChat('Hello again', { ch: 'party' }), true);
  assert.deepEqual(messages, [{ t: 'chatTyping', ch: 'party', on: true }, { t: 'chat', ch: 'party', text: 'Hello again', vo: 123 }]);
});

test('group voices traverse stamped chat and the receiver without carrying a language', async () => {
  for (const ch of ['party', 'guild']) {
    const { room, ws, delivered } = relay();
    const receiver = new OnlineSession({ id: 'listener' });
    const heard = [];
    receiver.onChat = (line) => heard.push(line);
    const incoming = parse({ t: 'chat', ch, text: 'Hello', vo: 123, lg: 2 });
    assert.equal(incoming.vo, 123);
    assert.equal(incoming.lg, undefined);
    await chatFrame.call(room, ws, speaker, incoming);
    const frame = delivered.find(([target]) => target === `${ch}-friend`)?.[1];
    assert.equal(frame.sg, 'stamp');
    receiver._receive(JSON.stringify(frame), SOCIAL_ROOM);
    assert.equal(heard[0]?.vo, 123);
    assert.equal(heard[0]?.lg, undefined);
  }
  assert.equal(parse({ t: 'chat', ch: 'whisper', to: 'Alice', text: 'Hello', vo: 123 }).vo, undefined);
  assert.equal(parse({ t: 'chat', text: 'Hello', vo: 123, lg: 2 }).lg, 2);
});

test('typing switches channels, expires without refresh, and respects current membership and blocks', () => {
  let at = 100;
  let open = true;
  const shared = {
    chatPanel: { input: { value: 'Hello party' }, isDraftOpen: () => open },
    chatLog: { active: 'party', hears: (sub) => sub !== 'blocked' },
    guildBook: { guild: { id: speaker.gi } }, social: { party: { id: speaker.party } },
  };
  const sent = [];
  const group = createGroupTyping({ shared, link: () => ({ sendChatTyping: (...args) => { sent.push(args); return true; } }), now: () => at });
  group.tick();
  assert.deepEqual(sent.splice(0), [['party', true]]);
  shared.chatLog.active = 'guild';
  group.tick();
  assert.deepEqual(sent.splice(0), [['party', false]]);
  shared.chatPanel.input.value = 'Hello company';
  group.tick();
  assert.deepEqual(sent.splice(0), [['guild', true]]);
  open = false;
  group.tick();
  assert.deepEqual(sent.splice(0), [['guild', false]]);

  const client = new OnlineSession({ id: 'listener' });
  client.onChatTyping = group.receive;
  const frame = { t: 'chatTyping', ch: 'guild', group: speaker.gi, id: speaker.id, name: speaker.name, sub: speaker.sub, at, on: true };
  const receive = (update = {}, room = SOCIAL_ROOM) => client._receive(JSON.stringify({ ...frame, ...update }), room);
  receive({}, 'world:0,0');
  receive({ group: 'g0000000002' });
  receive({ sub: 'blocked' });
  assert.deepEqual(group.names('guild'), []);
  receive({ at: ++at });
  assert.deepEqual(group.names('guild'), ['Alice']);
  assert.deepEqual(group.names('party'), []);
  assert.equal(group.typingOf('alice'), true);
  receive({ at: ++at, on: false });
  receive({ at: at - 1 });
  assert.deepEqual(group.names('guild'), []);
  receive({ at: ++at });
  at += 3500;
  assert.deepEqual(group.names('guild'), []);
  receive({ at: ++at });
  shared.guildBook.guild = { id: 'g0000000002' };
  assert.deepEqual(group.names('guild'), []);
});
