// RP2 consent: one answer (net/reachLaw.js mayReach) for every request another player can put on my screen, used by
// the directed asks (net/online.js _directedIn), party invites and friend requests (net/social.js), dice contests
// (rp/rolls/rpRolls.js) and touch effects (scenes/touchFx.js). Busy and AFK hold requests and name them afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mayReach, askOf, reachChoice, withReachChoice, REACH_KINDS } from '../src/net/reachLaw.js';
import { createReach } from '../src/net/reachHost.js';
import { OnlineSession } from '../src/net/online.js';
import { validTradeData, validDuelData, validPageData } from '../src/net/wire.js';
import { SocialState } from '../src/net/social.js';
import { ChatLog } from '../src/net/chat.js';
import { installRpRolls } from '../src/rp/rolls/rpRolls.js';
import { createTouchFx } from '../src/scenes/touchFx.js';

const BUSY = 4, AFK = 5;
const hears = (sub) => sub !== 'acct-blocked';
const isFriend = (sub) => sub === 'acct-friend';

test('the law: a block refuses every kind, even ones no choice covers', () => {
  for (const kind of [...REACH_KINDS, 'card']) assert.equal(mayReach(kind, 'acct-blocked', { hears }), 'blocked', kind);
  assert.equal(mayReach('card', 'acct-ann', { hears, prefs: { card: 'none' }, status: BUSY }), 'yes');
});

test('the law: nobody, friends only, everyone', () => {
  const prefs = { duel: 'none', touch: 'friends' };
  assert.equal(mayReach('duel', 'acct-friend', { hears, isFriend, prefs }), 'declined');
  assert.equal(mayReach('touch', 'acct-ann', { hears, isFriend, prefs }), 'declined');
  assert.equal(mayReach('touch', null, { hears, isFriend, prefs }), 'declined');
  assert.equal(mayReach('touch', 'acct-friend', { hears, isFriend, prefs }), 'yes');
  assert.equal(mayReach('trade', 'acct-ann', { hears, isFriend, prefs }), 'yes');
});

test('the law: Busy and AFK hold what would be allowed; a refusal stays a refusal', () => {
  assert.equal(mayReach('trade', 'acct-ann', { hears, status: BUSY }), 'held');
  assert.equal(mayReach('party', 'acct-friend', { hears, isFriend, status: AFK }), 'held');
  assert.equal(mayReach('duel', 'acct-ann', { hears, prefs: { duel: 'none' }, status: BUSY }), 'declined');
  assert.equal(mayReach('trade', 'acct-ann', { hears, status: 3 }), 'yes');
});

test('prefs keep only known kinds and choices', () => {
  assert.equal(reachChoice({ duel: 'maybe' }, 'duel'), 'all');
  assert.deepEqual(withReachChoice({ duel: 'none', bogus: 'none' }, 'touch', 'friends'), { duel: 'none', touch: 'friends' });
  assert.deepEqual(withReachChoice({ duel: 'none' }, 'duel', 'all'), {});
});

test('only an opening ask counts, never the frames of a session already taken up', () => {
  assert.equal(askOf('trade', { k: 'ask' }), true);
  for (const k of ['yes', 'no', 'offer', 'lock', 'confirm', 'commit', 'cancel']) assert.equal(askOf('trade', { k }), false, k);
  for (const k of ['start', 'strike', 'spell', 'end']) assert.equal(askOf('duel', { k }), false, k);
  assert.equal(askOf('wed', { k: 'ask' }), true);
  assert.equal(askOf('page', { to: 'me00' }), true);
  assert.equal(askOf('card', { ask: true }), false);
});

// The real _directedIn on a stand-in session: the gate passes, delivery is recorded.
function linkWith(reach) {
  const got = [];
  const link = { id: 'me00', peers: new Map([['ann0', { name: 'Ann', sub: 'acct-ann' }]]), hears, reach, _inDirectedSaid: new Set(), _deliver: (kind, fn) => fn() };
  const send = (kind, data, valid) => OnlineSession.prototype._directedIn.call(link, { id: 'ann0', sub: 'acct-ann', data }, 0, kind, new Map(), () => ({ pass: true, bucket: null }), 1, valid, (id, d) => got.push([kind, d.k ?? 'page']));
  return { got, send };
}
const PAGE = { to: 'me00', page: { head: 'Note', lines: ['Hello'] } };

test('directed asks: Busy holds a trade, duel or page ask, and a trade already open goes on', () => {
  const desk = createReach({ hears, status: () => BUSY, prefs: () => ({}), say: () => {} });
  const { got, send } = linkWith(desk.reach);
  send('trade', { to: 'me00', k: 'ask', s: 'abcdef' }, validTradeData);
  send('duel', { to: 'me00', k: 'ask', s: 'abcdef' }, validDuelData);
  send('page', PAGE, validPageData);
  assert.deepEqual(got, []);
  send('trade', { to: 'me00', k: 'offer', s: 'abcdef', r: 1, items: [], g: 5 }, validTradeData);
  assert.deepEqual(got, [['trade', 'offer']]);
  assert.equal(desk.held(), 3);
});

test('directed asks: a kind taken from nobody is dropped, others arrive', () => {
  const desk = createReach({ hears, status: () => 0, prefs: () => ({ duel: 'none' }), say: () => {} });
  const { got, send } = linkWith(desk.reach);
  send('duel', { to: 'me00', k: 'ask', s: 'abcdef' }, validDuelData);
  send('trade', { to: 'me00', k: 'ask', s: 'abcdef' }, validTradeData);
  assert.deepEqual(got, [['trade', 'ask']]);
  assert.equal(desk.held(), 0);
});

test('held requests are named once when Busy ends, then forgotten', () => {
  let status = BUSY;
  const said = [];
  const desk = createReach({ hears, status: () => status, prefs: () => ({}), say: (s) => said.push(s) });
  desk.reach('trade', 'acct-ann', 'Ann');
  desk.reach('trade', 'acct-ann', 'Ann');
  desk.reach('duel', 'acct-bo', 'Bo');
  assert.equal(desk.check(), false);
  status = 0;
  assert.equal(desk.check(), true);
  assert.equal(said.length, 1);
  assert.match(said[0], /Ann asked to trade; Bo challenged you to a duel/);
  assert.equal(desk.check(), false);
});

const INVITE = { t: 'social', k: 'invite', party: 'p1', from: { acct: 'acct-ann', name: 'Ann' }, members: [], at: 0, expires: 0 };

test('party invites: declined ones are dropped; held ones wait in the list without a pop-up', () => {
  for (const [prefs, status, kept, popped] of [[{}, 0, true, true], [{ party: 'none' }, 0, false, false], [{}, BUSY, true, false], [{ party: 'friends' }, 0, false, false]]) {
    const s = new SocialState();
    let pops = 0;
    s.onInvite = () => { pops++; };
    s.reach = createReach({ hears, friends: () => s.friends, status: () => status, prefs: () => prefs, say: () => {} }).reach;
    s.apply(structuredClone(INVITE));
    assert.equal(s.invites.has('p1'), kept, JSON.stringify(prefs));
    assert.equal(pops > 0, popped, JSON.stringify(prefs));
  }
});

test('friend requests: a choice of nobody hides them and their note; refilter applies a changed choice', () => {
  let prefs = {};
  const s = new SocialState();
  const notes = [];
  s.onNote = (n) => notes.push(n.code);
  s.reach = createReach({ hears, friends: () => s.friends, status: () => 0, prefs: () => prefs, say: () => {} }).reach;
  s.apply({ t: 'social', k: 'state', acct: 'acct-me', name: 'Me', friends: [], in: [{ acct: 'acct-ann', name: 'Ann' }], out: [], party: null, invites: [] });
  assert.equal(s.in.length, 1);
  prefs = { friend: 'none' };
  assert.equal(s.refilter(), 1);
  assert.equal(s.in.length, 0);
  s.apply({ t: 'social', k: 'note', code: 'friend.requested', acct: 'acct-bo', name: 'Bo' });
  assert.deepEqual(notes, []);
});

const contestAsk = (sub) => ({ k: 'ask', to: 'me', toName: 'Me', id: 'peer', name: 'Ann', sub, s: 0, ts: 0, at: null });

test('contests: a challenge taken from nobody, or held while Busy, leaves nothing on screen', () => {
  for (const [prefs, status, shown] of [[{}, 0, true], [{ contest: 'none' }, 0, false], [{}, BUSY, false]]) {
    const log = new ChatLog();
    const shared = { online: { id: 'me' }, chatLog: log, chatSafety: { reach: createReach({ hears, status: () => status, prefs: () => prefs, say: () => {} }).reach } };
    installRpRolls(shared);
    shared.online.onRpr(contestAsk('acct-ann'));
    assert.equal(log.tab('local').messages.length > 0, shown, JSON.stringify([prefs, status]));
  }
});

// A document stand-in just wide enough for the effect to count what it adds.
function fakeDoc() {
  const made = [];
  const node = () => ({ style: {}, classList: { add() {} }, append() {}, remove() {}, setAttribute() {}, set textContent(v) { this._t = v; }, get textContent() { return this._t; } });
  return { made, doc: { createElement: () => { const n = node(); made.push(n); return n; }, body: { append() {} }, head: { append() {} } } };
}

test('touch effects: a kiss aimed at me runs only if touch gestures from the speaker are taken', () => {
  for (const [verdict, runs] of [['yes', true], ['declined', false], ['held', false]]) {
    const { made, doc } = fakeDoc();
    const played = [];
    const fx = createTouchFx({ doc: /** @type {any} */ (doc), play: (v) => played.push(v) });
    const before = made.length;
    fx.line('ann0', 'kisses Me on the cheek.', () => null, 0, { name: 'Ann', myName: 'Me', reach: () => verdict });
    assert.equal(played.length > 0, runs, verdict);
    assert.equal(made.length > before, runs, `${verdict}: elements`);
  }
});
