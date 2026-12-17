// RP5 ground poses (net/groundPoseLaw.js, rp/groundPoseHost.js): /sit and /kneel pose the body, the pose rides the
// wire as `gp`, the chair's cancel set ends it, and peers draw it (2D lowered, 3D crouched or seated on the ground).
import test from 'node:test';
import assert from 'node:assert/strict';
import { groundPoseOfVerb, groundPoseEnds, groundSink, GROUND_POSES, GROUND_SIT_SHAPE } from '../src/net/groundPoseLaw.js';
import { createGroundPose } from '../src/rp/groundPoseHost.js';
import { validPose, poseChanged } from '../src/net/wire.js';
import { parseChatLine } from '../src/net/chatCommands.js';
import { lerpPose } from '../src/net/online.js';
import { seatedSink } from '../src/net/remotePlayers.js';
import { peerCamera, groundSeatFor } from '../src/net/peerBodies.js';
import { seatRigInput, SEAT_HIP_DROP } from '../src/player/seatPose.js';
import { createBench, hasArena2 } from './lib/bench.mjs';

const base = { x: 1, y: 2, z: 3, yaw: 0, pitch: 0 };
const sample = (o = {}) => ({ pos: [0, 0, 0], an: 0, cn: 0, ar: 0, hp: 50, room: 'interior:m1.1', ...o });

test('/sit and /kneel name a pose; other gestures do not', () => {
  assert.equal(parseChatLine('/sit').verb, 'sit');
  assert.equal(groundPoseOfVerb(parseChatLine('/sit').verb), GROUND_POSES.sit);
  assert.equal(groundPoseOfVerb(parseChatLine('/kneel Bea').verb), GROUND_POSES.kneel);
  assert.equal(groundPoseOfVerb(parseChatLine('/wave').verb), 0);
});

test('the wire keeps gp 1 and 2, drops anything else, and counts a change as a change', () => {
  assert.equal(validPose({ ...base, gp: 1 }).gp, 1);
  assert.equal(validPose({ ...base, gp: 2 }).gp, 2);
  for (const bad of [0, 3, -1, 1.5, '1', true]) assert.equal('gp' in validPose({ ...base, gp: bad }), false, String(bad));
  assert.equal('gp' in validPose(base), false, 'a standing pose keeps its old bytes');
  assert.ok(poseChanged(validPose(base), validPose({ ...base, gp: 1 })));
  assert.ok(poseChanged(validPose({ ...base, gp: 1 }), validPose({ ...base, gp: 2 })));
});

test('a peer\'s drawn pose carries gp between two poses, and a reused one clears it', () => {
  const a = validPose(base), b = validPose({ ...base, x: 2, gp: 1 });
  assert.equal(lerpPose(a, b, 0.5).gp, 1);
  const out = lerpPose(a, b, 0.5);
  assert.equal(lerpPose(a, a, 0.5, out).gp, undefined);
});

test('the cancel set: a step, a rise, a swing, a cast, a shot, a blow, death, a room, a mount, a climb, a seat', () => {
  const at = sample();
  assert.equal(groundPoseEnds(at, sample({ pos: [0.03, 0.05, 0.03] })), null, 'settling keeps it');
  const cases = {
    move: { pos: [0.2, 0, 0] }, rise: { pos: [0, 0.5, 0] }, hurt: { hp: 49 }, dead: { hp: 0 }, room: { room: 'world:1,1' },
  };
  for (const [why, o] of Object.entries(cases)) assert.equal(groundPoseEnds(at, sample(o)), why, why);
  for (const o of [{ an: 1 }, { cn: 1 }, { ar: 1 }]) assert.equal(groundPoseEnds(at, sample(o)), 'act', JSON.stringify(o));
  for (const o of [{ riding: true }, { climbing: true }, { seated: true }]) assert.equal(groundPoseEnds(at, sample(o)), 'busy', JSON.stringify(o));
  assert.equal(groundPoseEnds(at, sample({ hp: 60 })), null, 'healing keeps it');
});

test('the host: a gesture asks, the next frame poses, a step stands it up; a rider cannot sit', () => {
  const g = createGroundPose();
  assert.equal(g.step(sample()), 0);
  g.fromEmote('sit');
  assert.equal(g.step(sample()), 1);
  assert.deepEqual(g.poseField(), { gp: 1 });
  assert.equal(g.step(sample({ pos: [0.01, 0, 0] })), 1);
  assert.equal(g.step(sample({ pos: [0.5, 0, 0] })), 0);
  assert.equal(g.lastEnd(), 'move');
  assert.deepEqual(g.poseField(), {});
  g.fromEmote('kneel');
  assert.equal(g.step(sample({ riding: true })), 0, 'refused in the saddle');
  g.fromEmote('kneel');
  assert.equal(g.step(sample({ pos: [0.5, 0, 0] })), 2, 'anchored where it started');
  g.stand();
  assert.equal(g.code(), 0);
});

test('peers: the 2D body is lowered, a kneel crouches the 3D rig, a ground sit seats it lower than a chair', () => {
  assert.equal(seatedSink({ gp: 1 }), groundSink({ gp: 1 }));
  assert.ok(seatedSink({ gp: 1 }) > seatedSink({ gp: 2 }) && seatedSink({ gp: 2 }) > 0);
  assert.equal(seatedSink({ st: 16, gp: 1 }), SEAT_HIP_DROP, 'a chair seat wins');
  assert.equal(seatedSink({}), 0);
  assert.equal(peerCamera({ gp: 2, mv: 0 }, [0, 0, 0]).sneaking, true);
  assert.equal(peerCamera({ gp: 1, mv: 0 }, [0, 0, 0]).sneaking, false);
  const b = {};
  assert.equal(groundSeatFor(b, [0, 0, 0], 0, { gp: 2 }), null);
  const seat = groundSeatFor(b, [0, 0, 0], 0, { gp: 1 });
  assert.equal(seat.shape, GROUND_SIT_SHAPE);
  const ground = seatRigInput(seat.feet, seat.yaw, seat.top, {}, seat.shape), chair = seatRigInput([0, 0, 0], 0);
  assert.ok(ground.req.offset[1] < chair.req.offset[1], 'the pelvis drops further');
  assert.ok(ground.req.hands.L.at[1] < chair.req.hands.L.at[1], 'the hands rest on the ground');
});

test('bench: on the real motor a still body keeps the pose for seconds, a tap forward or a swing ends it', async (t) => {
  if (!hasArena2()) { t.skip('no ARENA2 (sh tools/fetch-data.sh)'); return; }
  const b = await createBench();
  const live = () => ({ pos: [...b.motor.pos], an: b.rig.swing.n, cn: b.rig.cast.n, ar: b.rig.shot?.n ?? 0, hp: b.entity.health, room: 'r' });
  const g = createGroundPose();
  b.run(0.5);
  g.fromEmote('sit');
  assert.equal(g.step(live()), 1);
  for (let i = 0; i < 180; i++) { b.step(); assert.equal(g.step(live()), 1, `still at frame ${i}`); }
  b.tap('forwards', 6);
  b.step(4);
  assert.equal(g.step(live()), 0);
  assert.equal(g.lastEnd(), 'move');
  b.run(0.5);
  g.fromEmote('kneel');
  assert.equal(g.step(live()), 2);
  assert.ok(b.attack(), 'a swing starts');
  b.step();
  assert.equal(g.step(live()), 0);
  assert.equal(g.lastEnd(), 'act');
});
