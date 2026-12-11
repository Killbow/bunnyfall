// Tests for Corvin's orrery (src/systems/legend/orreryLaw.js) and the sky watch (src/systems/legend/legendSkyWatch.js),
// Legend chapter 3.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ORRERY_CENTRE, ORRERY_R, ORRERY_RINGS, HUB_R, RING_R, JOIN_Y, JOIN_REACH, JOIN_WINDOW_S, SLICE_SIDE, SHARD_R,
  MARK_HURT, MARK_HURT_MAX, ORRERY_ARRIVE, ORRERY_TEXT,
  ringAngle, ringFrame, ringJoins, ringSlices, joinsStruck, strikeJoin, watchStep, shardEvery, shardSpot, shardHits,
  onOrreryFloor,
} from '../src/systems/legend/orreryLaw.js';
import {
  SKY_LOW, SKY_HIGH, SKY_STARE, SKY_READ_S, armSkyWatch, setSkyWatchSinks, skyWatchState, legendSkyWatch,
} from '../src/systems/legend/legendSkyWatch.js';

const deg = (d) => (d * Math.PI) / 180;
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

test('rings sweep their own orbits, at different speeds and directions', () => {
  assert.equal(new Set(ORRERY_RINGS.map(r => r.speed)).size, 3);
  assert.ok(ORRERY_RINGS.some(r => r.speed < 0) && ORRERY_RINGS.some(r => r.speed > 0));
  ORRERY_RINGS.forEach((r, k) => {
    const f = ringFrame(k, 1.3);
    assert.ok(Math.abs(flat(f.low, ORRERY_CENTRE) - r.orbit) < 1e-9);
    assert.ok(r.orbit - RING_R > HUB_R && r.orbit + RING_R < ORRERY_R, `ring ${k} fits between hub and rim`);
    assert.notEqual(ringAngle(k, 0), ringAngle(k, 5));
  });
});

test('each ring has two joins near the floor, one each side of its low point', () => {
  for (let k = 0; k < 3; k++) {
    const f = ringFrame(k, 0.7), [a, b] = ringJoins(k, 0.7);
    assert.equal(a[1], JOIN_Y);
    assert.ok(JOIN_Y > 0.5 && JOIN_Y < 2);
    assert.ok(Math.abs(flat(a, f.low) - flat(b, f.low)) < 1e-9);
    const sa = (a[0] - f.low[0]) * f.tangent[0] + (a[2] - f.low[2]) * f.tangent[2];
    const sb = (b[0] - f.low[0]) * f.tangent[0] + (b[2] - f.low[2]) * f.tangent[2];
    assert.ok(sa * sb < 0);
  }
});

test('a swing facing a join within reach strikes it; facing away does not', () => {
  const t = 3, k = 1, j = ringJoins(k, ringAngle(k, t))[0], f = ringFrame(k, ringAngle(k, t));
  const eye = [j[0] + f.radial[0] * 1.5, 1.6, j[2] + f.radial[2] * 1.5];
  const toward = [j[0] - eye[0], j[1] - eye[1], j[2] - eye[2]];
  assert.ok(joinsStruck(eye, toward, [false, false, false], t).some(([r, i]) => r === k && i === 0));
  const away = toward.map(v => -v);
  assert.equal(joinsStruck(eye, away, [false, false, false], t).length, 0);
  assert.equal(joinsStruck(eye, toward, [false, true, false], t).filter(([r]) => r === k).length, 0, 'broken rings are skipped');
  const far = [j[0] + f.radial[0] * (JOIN_REACH + 1), 1.6, j[2] + f.radial[2] * (JOIN_REACH + 1)];
  assert.equal(joinsStruck(far, [j[0] - far[0], j[1] - far[1], j[2] - far[2]], [false, false, false], t).filter(([r]) => r === k).length, 0);
});

test('both joins of one ring within the window crack it; too slow or the same join does not', () => {
  const s = [[NaN, NaN], [NaN, NaN], [NaN, NaN]];
  assert.equal(strikeJoin(s, 0, 0, 10), false);
  assert.equal(strikeJoin(s, 0, 0, 11), false, 'the same join twice is not a crack');
  assert.equal(strikeJoin(s, 0, 1, 11 + JOIN_WINDOW_S + 0.1), false, 'too slow');
  assert.equal(strikeJoin(s, 0, 0, 11 + JOIN_WINDOW_S + 1), true);
  assert.equal(strikeJoin(s, 1, 0, 20), false, 'other rings keep their own joins');
});

test('the low edge slices whoever stands on its path and passes beside whoever does not', () => {
  const k = 2, a = 0.4, f = ringFrame(k, a);
  const on = [f.low[0], 0, f.low[2]];
  const push = ringSlices(k, a, on);
  assert.ok(push);
  assert.ok(push[0] * f.ahead[0] + push[1] * f.ahead[2] > 0, 'pushed the way the ring travels');
  const beside = [f.low[0] + f.radial[0] * (SLICE_SIDE + 0.3), 0, f.low[2] + f.radial[2] * (SLICE_SIDE + 0.3)];
  assert.equal(ringSlices(k, a, beside), null);
  assert.equal(ringSlices(k, a, [on[0], 3, on[2]]), null, 'not while high above it');
});

test('looking up builds a measure into marks that hurt more each time; looking down lets it fall', () => {
  let w = { watch: 0, marks: 0 }, marks = [];
  for (let i = 0; i < 2000 && marks.length < 8; i++) {
    const s = watchStep(w, 0.05, deg(45), 0);
    if (s.mark) marks.push(s.hurt);
    w = s;
  }
  assert.equal(marks[0], MARK_HURT);
  assert.ok(marks[1] > marks[0]);
  assert.equal(marks.at(-1), MARK_HURT_MAX);
  const level = watchStep({ watch: 0, marks: 0 }, 0.5, deg(10), 0);
  assert.equal(level.up, false);
  assert.equal(level.watch, 0);
  const falling = watchStep({ watch: 0.5, marks: 0 }, 1, deg(-20), 0);
  assert.ok(falling.watch < 0.5 && falling.watch > 0);
  const slow = watchStep({ watch: 0, marks: 0 }, 0.5, deg(45), 0), fast = watchStep({ watch: 0, marks: 0 }, 0.5, deg(45), 2);
  assert.ok(fast.watch > slow.watch, 'broken rings make it build faster');
});

test('shards come faster with each ring broken and land on the floor, clear of the hub', () => {
  assert.ok(shardEvery(0) > shardEvery(1) && shardEvery(1) > shardEvery(2) && shardEvery(2) > shardEvery(3));
  for (const at of [ORRERY_CENTRE, [32, 0, 32 + ORRERY_R - 0.5], [32 - ORRERY_R + 1, 0, 32]]) {
    for (const [u, v] of [[0, 0], [0.25, 1], [0.5, 0.5], [0.9, 1]]) {
      const p = shardSpot(at, u, v), r = flat(p, ORRERY_CENTRE);
      assert.ok(r >= HUB_R + SHARD_R - 1e-9 && r <= ORRERY_R - SHARD_R + 1e-9, `spot ${p} at r ${r}`);
    }
  }
  const p = shardSpot(ORRERY_ARRIVE, 0, 0);
  assert.ok(shardHits(p, [p[0] + SHARD_R - 0.1, 0, p[2]]));
  assert.ok(!shardHits(p, [p[0] + SHARD_R + 0.1, 0, p[2]]));
  assert.ok(onOrreryFloor(ORRERY_ARRIVE));
});

test('every orrery line has English text', () => {
  for (const [k, v] of Object.entries(ORRERY_TEXT)) assert.ok(v[0].length > 0 && v[1] === `legend.orrery.${k}`, k);
});

test('the sky watch: armed, read at night within the band, lost by staring straight up', () => {
  const said = [], noted = [];
  setSkyWatchSinks({ say: (s) => said.push(s), note: (a) => noted.push(a) });
  const mid = (SKY_LOW + SKY_HIGH) / 2;
  legendSkyWatch({ dt: SKY_READ_S + 1, night: true, pitch: mid, outside: true });
  assert.equal(noted.length, 0, 'nothing until a quest arms it');

  armSkyWatch();
  legendSkyWatch({ dt: 1, night: false, pitch: mid, outside: true });
  legendSkyWatch({ dt: 1, night: false, pitch: mid, outside: true });
  assert.equal(said.length, 1, 'the daytime line is said once');
  assert.equal(skyWatchState().read, 0);

  legendSkyWatch({ dt: 1, night: true, pitch: mid, outside: false });
  assert.equal(skyWatchState().read, 0, 'not indoors');
  for (let i = 0; i < 5; i++) legendSkyWatch({ dt: 1, night: true, pitch: mid, outside: true });
  assert.equal(skyWatchState().read, 5);
  for (let i = 0; i < 20; i++) legendSkyWatch({ dt: 0.1, night: true, pitch: SKY_STARE + 0.1, outside: true });
  assert.equal(skyWatchState().read, 0, 'staring up loses the reading');
  assert.equal(noted.length, 0);

  legendSkyWatch({ dt: 3, night: true, pitch: SKY_LOW - 0.05, outside: true });
  assert.equal(skyWatchState().read, 0, 'too low does not count');
  for (let i = 0; i < SKY_READ_S; i++) legendSkyWatch({ dt: 1, night: true, pitch: mid, outside: true });
  assert.deepEqual(noted, ['stars-read']);
  assert.equal(skyWatchState().armed, false);
});

test('each made level paints into its own texture archive', async () => {
  const { SIFRIT_ARENA_ART } = await import('../src/world/sifritArena/sifritArenaModel.js');
  const { JAMES_TIMBER_ART } = await import('../src/world/jamesChase/jamesChaseModel.js');
  const { ODILE_HALL_ART } = await import('../src/world/odileStage/odileStageModel.js');
  const { ORRERY_ART } = await import('../src/world/orrery/orreryModel.js');
  const { HULDA_ART } = await import('../src/world/hulda/huldaModel.js');
  const { ALDOUS_ART } = await import('../src/world/aldous/aldousModel.js');
  const { EDRIN_ART } = await import('../src/world/edrin/edrinModel.js');
  const { VEYL_ART } = await import('../src/world/veyl/veylModel.js');
  const { YSMAY_ART } = await import('../src/world/ysmay/ysmayModel.js');
  const { ILSABET_ART } = await import('../src/world/ilsabet/ilsabetModel.js');
  const { RODNEY_ART } = await import('../src/world/rodney/rodneyModel.js');
  const arts = [SIFRIT_ARENA_ART, JAMES_TIMBER_ART, ODILE_HALL_ART, ORRERY_ART, HULDA_ART, ALDOUS_ART, EDRIN_ART, VEYL_ART, YSMAY_ART, ILSABET_ART, RODNEY_ART];
  assert.equal(new Set(arts).size, arts.length, `shared archive among ${arts.join(', ')}`);
});
