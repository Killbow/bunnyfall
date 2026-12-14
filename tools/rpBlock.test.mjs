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
