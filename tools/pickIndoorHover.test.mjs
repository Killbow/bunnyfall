import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickIndoorHover } from '../src/ui/worldPlaque.js';
import { setInteractionMode } from '../src/player/interactionMode.js';

const eye = [0, 1, 0];
const dir = [0, 0, -1];
const openAir = { raycast: () => Infinity };
const box = (key, z, extra = {}) => ({
  key, aabb: { min: [-0.5, 0, z - 0.2], max: [0.5, 2, z] }, distance: 76.8, reach: 10, ...extra,
});
const foeAt = (z, hostile) => ({ ai: { feet: [0, 0, z], height: 1.8, isHostile: hostile } });

function run({ targets, foes, host = {}, mode = 'grab', d = dir }) {
  setInteractionMode(mode);
  const log = [];
  const out = pickIndoorHover({
    eye, dir: d, collider: openAir, host,
    targets: () => { log.push('targets'); return targets; },
    foes: () => { log.push('foes'); return foes; },
  });
  return { out, log };
}

test('a null direction returns null and reads nothing', () => {
  const peer = () => assert.fail('peer read'), prof = () => assert.fail('prof read');
  const { out, log } = run({ targets: [box('shelf', -2)], foes: [], d: null, host: { peerHoverPick: peer, profHoverPick: prof } });
  assert.equal(out, null);
  assert.deepEqual(log, []);
});

test('the ground pick wins with no bodies under the ray', () => {
  const { out } = run({ targets: [box('shelf', -2)], foes: [] });
  assert.equal(out.key, 'shelf');
});

test('a hostile body in front of the ground pick wins', () => {
  const { out } = run({ targets: [box('shelf', -2)], foes: [foeAt(-1, true)] });
  assert.equal(out.key, 'mobileFoe:0');
});

test('a peaceful body in front of a near door yields to the door', () => {
  const { out } = run({ targets: [box('door', -3, { door: true })], foes: [foeAt(-1, false)] });
  assert.equal(out.key, 'door');
});

test('the current interaction mode reaches the door pass', () => {
  const { out } = run({ targets: [box('door', -3, { door: true })], foes: [foeAt(-1, false)], mode: 'steal' });
  assert.equal(out.key, 'mobileFoe:0');
  setInteractionMode('grab');
});

test('targets once, then the peer, then the profession pick, in that order', () => {
  const log2 = [];
  const host = {
    peerHoverPick() { log2.push(this === host ? 'peer' : 'peer-unbound'); return null; },
    profHoverPick(ray) { log2.push(this === host ? 'prof' : 'prof-unbound'); return ray; },
  };
  const { log } = run({ targets: [box('shelf', -2)], foes: [foeAt(-5, true)], host });
  assert.deepEqual(log, ['targets', 'foes']);
  assert.deepEqual(log2, ['peer', 'prof']);
});

test('a nearer peer wins the race', () => {
  const host = { peerHoverPick: () => ({ key: 'peer:7', distance: 0.5, reach: 3 }) };
  const { out } = run({ targets: [box('shelf', -2)], foes: [], host });
  assert.equal(out.key, 'peer:7');
});

test('the profession pick sees the winner and may replace it', () => {
  let seen = null;
  const over = { key: 'vein', distance: 1, reach: 3 };
  const { out } = run({ targets: [box('shelf', -2)], foes: [], host: { profHoverPick: (ray) => { seen = ray; return over; } } });
  assert.equal(seen.key, 'shelf');
  assert.equal(out, over);
});

test('a profession pick that answers nothing keeps the winner', () => {
  for (const none of [null, undefined]) {
    const { out } = run({ targets: [box('shelf', -2)], foes: [], host: { profHoverPick: () => none } });
    assert.equal(out.key, 'shelf');
  }
});

test('nothing under the ray returns null', () => {
  const { out } = run({ targets: [], foes: [] });
  assert.equal(out, null);
});

const doorWatch = (z) => {
  const reads = { n: 0 };
  const t = box('door', z);
  Object.defineProperty(t, 'door', { get: () => { reads.n += 1; return true; }, enumerable: true });
  return { t, reads };
};

test('the door distance is read only for a peaceful body outside steal mode', () => {
  const cases = [
    { foes: [foeAt(-1, true)], want: 'mobileFoe:0', reads: 0 },
    { foes: [], want: 'door', reads: 0 },
    { foes: [foeAt(-1, false)], mode: 'steal', want: 'mobileFoe:0', reads: 0 },
    { foes: [foeAt(-1, false)], want: 'door', reads: 1 },
  ];
  for (const { foes, mode = 'grab', want, reads: n } of cases) {
    const { t, reads } = doorWatch(-3);
    const { out } = run({ targets: [t], foes, mode });
    assert.equal(out.key, want);
    assert.equal(reads.n, n);
  }
  setInteractionMode('grab');
});

test('a peaceful body with no door within reach behind it keeps the hit', () => {
  const { t, reads } = doorWatch(-60);
  const { out } = run({ targets: [t], foes: [foeAt(-1, false)] });
  assert.equal(out.key, 'mobileFoe:0');
  assert.equal(reads.n, 1);
});

test('a companion in front yields to a ground pick that answers the press', () => {
  const { t, reads } = doorWatch(-3);
  const friend = { ...foeAt(-1, false), companion: {} };
  const { out } = run({ targets: [t], foes: [friend] });
  assert.equal(out.key, 'door');
  assert.equal(reads.n, 0);
});

test('a tie goes to the ground pick over the peer, and to the peer over the body', () => {
  const ground = run({ targets: [box('shelf', -2)], foes: [] }).out;
  const atGround = { peerHoverPick: () => ({ key: 'peer:1', distance: ground.distance, reach: 3 }) };
  assert.equal(run({ targets: [box('shelf', -2)], foes: [], host: atGround }).out.key, 'shelf');
  const body = run({ targets: [], foes: [foeAt(-1, true)] }).out;
  const atBody = { peerHoverPick: () => ({ key: 'peer:2', distance: body.distance, reach: 3 }) };
  assert.equal(run({ targets: [], foes: [foeAt(-1, true)], host: atBody }).out.key, 'peer:2');
});

test('a throwing target or body list stops the pick before the later reads', () => {
  const peer = () => assert.fail('peer read');
  const boom = () => { throw new Error('boom'); };
  let foesRead = false;
  assert.throws(() => pickIndoorHover({
    eye, dir, collider: openAir, host: { peerHoverPick: peer },
    targets: boom, foes: () => { foesRead = true; return []; },
  }), /boom/);
  assert.equal(foesRead, false);
  assert.throws(() => pickIndoorHover({
    eye, dir, collider: openAir, host: { peerHoverPick: peer },
    targets: () => [], foes: boom,
  }), /boom/);
});
