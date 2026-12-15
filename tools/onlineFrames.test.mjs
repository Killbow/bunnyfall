import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OnlineSession } from '../src/net/online.js';
import { ONLINE_FRAME_HANDLERS } from '../src/net/onlineFrames/index.js';
import { SOCIAL_ROOM } from '../src/net/wire.js';

const TYPES = ['welcome', 'host', 'world', 'foes', 'own', 'hit', 'trade', 'cast', 'card', 'page', 'duel', 'coop', 'dref', 'wed',
  'wild', 'wref', 'arena', 'gate', 'siege', 'raid', 'sev', 'serpent', 'wdun', 'rite', 'star', 'ef', 'bw', 'bk', 'sd', 'mn', 'kt', 'eg',
  'watch', 'grant', 'ow', 'park', 'parks', 'parkYeet', 'caravan', 'act', 'join', 'leave', 'trav', 'renown', 'guild',
  'pose', 'chat', 'chatTyping', 'holdem', 'iliac', 'gambit', 'roll', 'bard', 'red', 'smsg', 'restart', 'event', 'home', 'dm',
  'frozen', 'muted', 'law', 'banned', 'slowed', 'lease', 'social', 'stp', 'fol', 'rf', 'hub', 'n', 'found', 'ldo',
  'cfg', 'party', 'amap', 'quest', 'error', 'rpr', 'story', 'cw', 'qf'];
const ODD = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', '', 'WELCOME', 'chat ', null, undefined, 5, {}];
const NOW = 4242;
const frame = OnlineSession.prototype._frame;

/** @param {Record<string, any>} [extra] */
function session(extra = {}) {
  const calls = [];
  const s = {
    stats: { received: 0 }, room: 'cell:1', id: 'me', calls,
    _now() { calls.push(['_now']); return NOW; },
    _lawIn(room, now) { calls.push(['_lawIn', room, now]); return s.lawOk; },
    _lineIn(room, ch, now) { calls.push(['_lineIn', room, ch, now]); return true; },
    _deliver(kind, fn) { calls.push(['_deliver', kind]); fn(); },
    lawOk: true,
    ...extra,
  };
  return s;
}

/** @param {string} t @param {Function} fn */
function swapped(t, fn, run) {
  const was = ONLINE_FRAME_HANDLERS.get(t);
  ONLINE_FRAME_HANDLERS.set(t, fn);
  try { run(); } finally { ONLINE_FRAME_HANDLERS.set(t, was); }
}

test('onlineFrames: the table includes every known frame type, each a plain function', () => {
  assert.deepEqual([...ONLINE_FRAME_HANDLERS.keys()].sort(), [...TYPES].sort());
  assert.ok(ONLINE_FRAME_HANDLERS instanceof Map);
  for (const [t, fn] of ONLINE_FRAME_HANDLERS) {
    assert.equal(typeof fn, 'function', t);
    assert.ok(Object.hasOwn(fn, 'prototype'), `${t} is not an arrow function`);
  }
  const law = ONLINE_FRAME_HANDLERS.get('law');
  assert.equal(ONLINE_FRAME_HANDLERS.get('banned'), law);
  assert.equal(ONLINE_FRAME_HANDLERS.get('slowed'), law);
  assert.equal(ONLINE_FRAME_HANDLERS.get('bw'), ONLINE_FRAME_HANDLERS.get('bk'));
  assert.equal(new Set(ONLINE_FRAME_HANDLERS.values()).size, TYPES.length - 3);
});

test('onlineFrames: each type reaches its handler once, with the session, the room, the time, and primary', () => {
  for (const t of TYPES) {
    for (const [room, primary] of [[undefined, true], ['cell:1', true], ['cell:2', false]]) {
      const s = session();
      const seen = [];
      swapped(t, function (...args) { seen.push([this, ...args]); }, () => {
        const m = { t };
        if (room === undefined) frame.call(s, m); else frame.call(s, m, room);
        assert.equal(s.stats.received, 1, t);
        assert.equal(seen.length, 1, t);
        assert.equal(seen[0][0], s, t);
        assert.deepEqual(seen[0].slice(1), [m, room ?? 'cell:1', NOW, primary], t);
      });
    }
  }
});

test('onlineFrames: odd and unknown types run nothing after the count', () => {
  for (const t of ODD) {
    const read = [];
    const s = session();
    const p = new Proxy(s, { get(o, k) { read.push(k); return o[k]; } });
    frame.call(p, { t }, 'cell:1');
    assert.equal(s.stats.received, 1, String(t));
    assert.deepEqual([...new Set(read)].sort(), ['_now', 'room', 'stats'], String(t));
    assert.deepEqual(s.calls, [['_now']], String(t));
  }
  const s = session();
  frame.call(s, {}, 'cell:1');
  assert.equal(s.stats.received, 1);
});

test('onlineFrames: a staff chat nudge the hub would not send never becomes a chat line', () => {
  const said = [];
  const bad = [
    [{ t: 'chat', ch: 'staff', id: 'p', text: 'hi' }, 'cell:1', true],
    [{ t: 'chat', ch: 'staff', id: 'p', text: 'hi' }, SOCIAL_ROOM, true],
    [{ t: 'chat', ch: 'staff', id: 'p', text: 'hi', sl: 7 }, 'cell:1', true],
    [{ t: 'chat', ch: 'staff', id: 'p', text: 'hi', sl: 7 }, SOCIAL_ROOM, false],
  ];
  for (const [m, room, lawOk] of bad) {
    const s = session({ lawOk, onChat: (l) => said.push(l), onStaffNudge: (n) => said.push(n) });
    frame.call(s, m, room);
    assert.equal(said.length, 0, JSON.stringify([m, room]));
    assert.ok(!s.calls.some((c) => c[0] === '_lineIn' || c[0] === '_deliver'), JSON.stringify(s.calls));
    assert.equal(s.staffOk, undefined);
  }
  const s = session({ onChat: (l) => said.push(['chat', l]), onStaffNudge: (n) => said.push(['nudge', n]) });
  frame.call(s, { t: 'chat', ch: 'staff', id: 'p', text: 'hi', sl: 7 }, SOCIAL_ROOM);
  assert.deepEqual(said, [['nudge', { sl: 7 }]]);
  assert.equal(s.staffOk, true);
  said.length = 0;
  const c = session({ onChat: (l) => said.push(l) });
  frame.call(c, { t: 'chat', id: 'p', name: 'Pat', text: 'hi' }, 'cell:1');
  assert.equal(said.length, 1);
  assert.equal(said[0].text, 'hi');
  assert.deepEqual(c.calls.map((x) => x[0]), ['_now', '_lineIn', '_deliver']);
});

test('onlineFrames: law, banned, and slowed share one bucket', () => {
  const frames = [
    [{ t: 'law', order: 'be kind' }, 'onLaw', { order: 'be kind' }],
    [{ t: 'banned', until: 99 }, 'onBanned', { until: 99 }],
    [{ t: 'slowed', ms: 500 }, 'onSlowed', { ms: 500 }],
  ];
  for (const [m, hook, want] of frames) {
    const got = [];
    const shut = session({ lawOk: false, onLaw: (x) => got.push(x), onBanned: (x) => got.push(x), onSlowed: (x) => got.push(x) });
    frame.call(shut, m, SOCIAL_ROOM);
    assert.deepEqual(shut.calls, [['_now'], ['_lawIn', SOCIAL_ROOM, NOW]], m.t);
    assert.equal(got.length, 0, m.t);
    const open = session({ [hook]: (x) => got.push(x) });
    frame.call(open, m, SOCIAL_ROOM);
    assert.deepEqual(open.calls, [['_now'], ['_lawIn', SOCIAL_ROOM, NOW], ['_deliver', 'chat']], m.t);
    assert.deepEqual(got, [want], m.t);
  }
});
