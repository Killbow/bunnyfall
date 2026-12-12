// Tests for Grimsbane's deep hall (src/systems/legend/huldaLaw.js), Legend chapter 4.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HULDA_CENTRE, HALL_R, BAY_R, BAYS, BAY_HALF, BUTTRESS_HALF, STAB_START, STALL_AT, SHORE_PLANK, SHORE_KNOCK, BAIT_S,
  TELL_S, STALL_S, HITS_TO_BREAK, WOUNDS_TO_WIN, CAVED_TO_LOSE, TEAR_DROP, LAMP_BURN_S, HULDA_ARRIVE, HULDA_EXIT_AT,
  TIMBER_AT, ORE_AT, HULDA_TEXT,
  bayAngle, bayPoint, postAt, lampAt, faceAt, pinnedAt, bayOf, laneOf, inLane, reaches, newMine, mineStep, strikeHulda, take,
  workPost, relight, swingTarget, pickBay, cavedCount, isDark, dwellSeconds, moveSeconds,
} from '../src/systems/legend/huldaLaw.js';

const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const fixed = (v) => () => v;
/** Runs the mine for `secs` in small steps, collecting the events. */
const run = (m, secs, rand = fixed(0.5), dt = 0.05) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...mineStep(m, dt, rand)); return ev; };
/** Puts Hulda in bay k, about to arrive. */
const arriving = (m, k) => Object.assign(m.hulda, { mode: 'moving', from: k, bay: k, t: 0, dur: 0.01 });
/** A swing from the hall's middle side of a point, facing it. */
const facing = (p, back = 1.6) => {
  const dx = p[0] - HULDA_CENTRE[0], dz = p[2] - HULDA_CENTRE[2], l = Math.hypot(dx, dz) || 1;
  const eye = [p[0] - (dx / l) * back, 1.6, p[2] - (dz / l) * back];
  return [eye, [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]];
};

test('six bays round the hall, each between two buttresses, the way in on a buttress', () => {
  assert.equal(BAYS, 6);
  assert.ok(BUTTRESS_HALF > 0 && BAY_HALF + BUTTRESS_HALF - Math.PI / BAYS < 1e-9);
  for (let k = 0; k < BAYS; k++) {
    assert.equal(bayOf(postAt(k)), k, `bay ${k}'s post stands in bay ${k}`);
    assert.equal(bayOf(lampAt(k)), k, `bay ${k}'s lamp hangs in bay ${k}`);
    assert.equal(bayOf(faceAt(k)), k);
    assert.ok(flat(faceAt(k), HULDA_CENTRE) < BAY_R && flat(postAt(k), HULDA_CENTRE) > HALL_R);
  }
  assert.equal(bayOf(HULDA_CENTRE), -1, 'the middle is no bay');
  assert.equal(bayOf(HULDA_ARRIVE), -1, 'the arrival is on the open floor');
  const exitBearing = Math.atan2(HULDA_EXIT_AT[2] - HULDA_CENTRE[2], HULDA_EXIT_AT[0] - HULDA_CENTRE[0]);
  for (let k = 0; k < BAYS; k++) assert.ok(Math.abs(exitBearing - bayAngle(k)) > BAY_HALF, 'the way out is not inside a bay');
  assert.ok(flat(TIMBER_AT, HULDA_CENTRE) < 5 && flat(ORE_AT, HULDA_CENTRE) < 5, 'the supplies are by the hoist');
});

test('a lane runs from a bay\'s face through the middle to the far face', () => {
  for (let k = 0; k < BAYS; k++) {
    const l = laneOf(k);
    assert.ok(Math.abs(l.len - 2 * flat(faceAt(k), HULDA_CENTRE)) < 1e-6);
    assert.ok(inLane(k, [HULDA_CENTRE[0], 0, HULDA_CENTRE[2]]));
    assert.ok(inLane(k, faceAt((k + 3) % BAYS)));
    assert.ok(!inLane(k, postAt((k + 1) % BAYS)), 'a neighbouring bay is out of the lane');
  }
});

test('a dwelling Hulda drains her bay, faster in the dark, and bursts after two bays', () => {
  const m = newMine(0);
  arriving(m, 1);
  let ev = run(m, 0.1);
  assert.ok(ev.some((e) => e.kind === 'arrive' && e.k === 1));
  assert.equal(m.hulda.mode, 'dwelling');
  run(m, 2);
  const lit = STAB_START - m.stab[1];
  assert.ok(lit > 0);
  const d = newMine(0); d.fuel[1] = 0; arriving(d, 1); run(d, 0.1); run(d, 2);
  assert.ok(STAB_START - d.stab[1] > lit * 1.4, 'a dark bay drains faster');
  // First dwell ends in a move, the second in a burst warning.
  const m2 = newMine(0); m2.stab.fill(1);
  arriving(m2, 2);
  ev = run(m2, dwellSeconds(0) + 0.3);
  assert.ok(ev.some((e) => e.kind === 'move'), 'after one dwell she moves on');
  ev = run(m2, moveSeconds(0) + dwellSeconds(0) + 0.4);
  assert.ok(ev.some((e) => e.kind === 'tell'), 'after the second she comes out');
});

test('ore laid at a post calls her there, and she comes out at once', () => {
  const m = newMine(0);
  take(m, 'ore');
  assert.equal(workPost(m, 3), 'bait');
  assert.equal(m.carry, null);
  assert.equal(m.bait[3], BAIT_S);
  assert.equal(pickBay(m, fixed(0)), 3);
  assert.equal(pickBay(m, fixed(0.99)), 3);
  m.stab[3] = 1;
  arriving(m, 3);
  const ev = run(m, 3 + TELL_S + 0.5);
  assert.ok(ev.some((e) => e.kind === 'tell' && e.k === 3 && e.holds));
  assert.ok(ev.some((e) => e.kind === 'stall' && e.k === 3));
  assert.equal(m.bait[3], 0, 'the ore is eaten');
});

test('a plank shores a bay past the mark; bare hands only knock it tight', () => {
  const m = newMine(0);
  m.stab[2] = 0.5;
  assert.equal(workPost(m, 2), 'knock');
  assert.ok(Math.abs(m.stab[2] - (0.5 + SHORE_KNOCK)) < 1e-9);
  take(m, 'plank');
  assert.equal(workPost(m, 2), 'holds');
  assert.ok(m.stab[2] >= STALL_AT);
  take(m, 'plank'); m.stab[2] = 0.95; workPost(m, 2);
  assert.equal(m.stab[2], 1, 'footing tops out');
  assert.ok(SHORE_PLANK > STALL_AT - 0.5, 'one plank lifts a fresh-drained bay past the mark');
});

test('a held bay pins her; six blows break the stall; four stalls win', () => {
  const m = newMine(0);
  for (let w = 1; w <= WOUNDS_TO_WIN; w++) {
    Object.assign(m.hulda, { mode: 'stalled', bay: 1, t: 0, dur: STALL_S, hits: 0 });
    let ev = [];
    for (let i = 0; i < HITS_TO_BREAK - 1; i++) ev.push(...strikeHulda(m));
    assert.ok(!ev.some((e) => e.kind === 'wound'));
    ev = strikeHulda(m);
    assert.ok(ev.some((e) => e.kind === 'wound' && e.n === w));
    if (w < WOUNDS_TO_WIN) { assert.equal(m.hulda.mode, 'recoil'); assert.equal(m.won, false); }
  }
  assert.equal(m.won, true);
  assert.equal(m.hulda.mode, 'dying');
  assert.deepEqual(strikeHulda(m), [], 'nothing more once she is still');
  assert.deepEqual(strikeHulda(newMine(0)), [], 'no blow lands while she is in the rock');
});

test('a stall not broken in time tears the shoring', () => {
  const m = newMine(0);
  m.stab[4] = 0.8;
  Object.assign(m.hulda, { mode: 'stalled', bay: 4, t: 0, dur: STALL_S, hits: 0 });
  const ev = run(m, STALL_S + 0.1);
  assert.ok(ev.some((e) => e.kind === 'tear' && e.k === 4));
  assert.ok(Math.abs(m.stab[4] - (0.8 - TEAR_DROP)) < 0.01);
  assert.equal(m.hulda.mode, 'moving');
});

test('a weak bay caves when she bursts, with the lane; three caves bring the hall down', () => {
  const m = newMine(0);
  for (let i = 0; i < CAVED_TO_LOSE; i++) {
    m.stab[i] = 0.3;
    Object.assign(m.hulda, { mode: 'telling', bay: i, t: 0, dur: TELL_S });
    const ev = run(m, TELL_S + 0.1);
    assert.ok(ev.some((e) => e.kind === 'burst' && !e.holds));
    assert.ok(ev.some((e) => e.kind === 'cave' && e.k === i && e.lane));
    assert.equal(m.lost, i === CAVED_TO_LOSE - 1);
  }
  assert.equal(cavedCount(m), CAVED_TO_LOSE);
  assert.equal(isDark(m, 0), false, 'a caved bay is not a dark bay');
  assert.equal(workPost(m, 0), null, 'a caved bay cannot be shored');
});

test('a bay eaten to nothing caves in on its own, and she moves on', () => {
  const m = newMine(0);
  m.stab[5] = 0.02;
  Object.assign(m.hulda, { mode: 'dwelling', bay: 5, t: 0, dur: 8 });
  const ev = run(m, 2);
  assert.ok(ev.some((e) => e.kind === 'cave' && e.k === 5 && !e.lane));
  assert.notEqual(m.hulda.bay, 5);
  assert.equal(pickBay(m, fixed(0.3)) === 5, false, 'never back into rubble');
});

test('lamps burn out over their time and a blow relights them', () => {
  const m = newMine(0);
  m.fuel[2] = 0.01;
  const ev = run(m, 1);
  assert.ok(ev.some((e) => e.kind === 'dark' && e.k === 2));
  assert.ok(isDark(m, 2));
  assert.equal(relight(m, 2), true);
  assert.equal(m.fuel[2], 1);
  assert.ok(LAMP_BURN_S >= 30, 'a lamp lasts long enough to do other work');
});

test('a swing meets what it faces: Hulda first when she is out, then the nearest thing', () => {
  const m = newMine(0);
  let [eye, fwd] = facing(lampAt(1));
  assert.deepEqual(swingTarget(m, eye, fwd), { kind: 'lamp', k: 1 });
  [eye, fwd] = facing(postAt(3));
  assert.deepEqual(swingTarget(m, eye, fwd), { kind: 'post', k: 3 });
  [eye, fwd] = facing([TIMBER_AT[0], 0.8, TIMBER_AT[2]]);
  assert.equal(swingTarget(m, eye, fwd)?.kind, 'timber');
  [eye, fwd] = facing([ORE_AT[0], 0.6, ORE_AT[2]]);
  assert.equal(swingTarget(m, eye, fwd)?.kind, 'ore');
  Object.assign(m.hulda, { mode: 'stalled', bay: 3, t: 0, dur: STALL_S, hits: 0 });
  [eye, fwd] = facing(pinnedAt(3), 2.2);
  assert.deepEqual(swingTarget(m, eye, fwd), { kind: 'hulda', k: 3 });
  assert.equal(reaches(eye, fwd.map((v) => -v), pinnedAt(3)), Infinity, 'facing away meets nothing');
});

test('the words are all there', () => {
  for (const [en, key] of Object.values(HULDA_TEXT)) { assert.ok(en.length > 3); assert.match(key, /^legend\.hulda\.\w+$/); }
  assert.ok(bayPoint(0, 10)[0] > HULDA_CENTRE[0]);
});

test('the host stands the hall, runs the fight from swings and ends it with the act', async () => {
  const { createHuldaHost } = await import('../src/systems/legend/huldaHost.js');
  const { createHuldaDressing } = await import('../src/systems/legend/huldaShow.js');
  const { HULDA_IDS } = await import('../src/systems/legend/huldaLaw.js');
  let ms = 1000;
  const said = [], notes = [], hurts = [], moved = [];
  let left = 0;
  const fakeShow = { open() {}, opening: () => false, moment() {}, cue() {}, win() {}, lose() {}, frame() {}, close() {} };
  const renderer = { createMesh: () => ({}), destroyMesh() {}, uploadTexture() {}, moveBillboardBatch: (b, p) => moved.push([b, p]) };
  const host = createHuldaHost({
    renderer, say: (x) => said.push(x), enter() {}, leave: () => { left++; }, loc: () => where, hurt: (s) => hurts.push(s),
    now: () => ms, note: (a) => notes.push(a), rand: () => 0.5, sound() {}, plate: () => ({ set() {} }),
    dress: () => createHuldaDressing({ makeShow: () => fakeShow }), zones: () => ({ add() {}, frame() {}, clear() {} }),
  });
  const where = { legendStage: HULDA_IDS.stage, id: HULDA_IDS.id, locationIndex: HULDA_IDS.id };
  if (!host.isHere(where)) { const { legendStageLocation } = await import('../src/world/legendStage/legendStageLevel.js'); Object.assign(where, legendStageLocation(HULDA_IDS, { key: 't', px: 1, py: 1 })); }
  assert.ok(host.isHere(where));
  const draws = [];
  const ctx = { dynamicDraws: draws, exitDoors: [], addTeardown() {}, addActivationNamer() {}, collider: { addMesh() {} },
    standProfFlats: async (a, r) => ({ archive: a, record: r }) };
  host.stand(ctx, where);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(draws.length >= 2 + 6 * 5, 'the hall, its dressing and every bay\'s movers');
  assert.equal(ctx.exitDoors.length, 1);
  const tick = (secs, at = [32, 0, 32]) => { for (let t = 0; t < secs; t += 0.05) { ms += 50; host.frame(where, at, { yaw: 0, pitch: 0, eye: [at[0], 1.6, at[2]] }); } };
  tick(0.2);
  // Take a plank and shore bay 0.
  const st0 = host.state();
  assert.equal(st0.phase, 'fight');
  let [eye, fwd] = facing([TIMBER_AT[0], 0.8, TIMBER_AT[2]]);
  host.swing(eye, fwd);
  assert.equal(host.state().mine.carry, 'plank');
  [eye, fwd] = facing(postAt(0));
  host.swing(eye, fwd);
  assert.equal(host.state().mine.carry, null);
  assert.ok(host.state().mine.stab[0] >= STALL_AT);
  // Four stalls broken through the probe's parts, each by six blows on her face.
  for (let w = 0; w < WOUNDS_TO_WIN; w++) {
    host.ask({ part: 'stall' });
    const k = host.state().mine.hulda.bay;
    [eye, fwd] = facing(pinnedAt(k), 2.2);
    for (let i = 0; i < HITS_TO_BREAK; i++) host.swing(eye, fwd);
    tick(3);
  }
  assert.equal(host.state().mine.won, true);
  assert.deepEqual(notes, ['hulda-seam']);
  assert.ok(moved.some(([b, p]) => b.archive === 182 && p[0][1] > 0), 'her picture stood out of the rock');
  tick(16);
  assert.equal(left, 1, 'the way home after her lines');
  assert.ok(said.some((x) => /Sifrit/.test(x)));
});

test('the host loses the fight when three bays cave, and takes the player out', async () => {
  const { createHuldaHost } = await import('../src/systems/legend/huldaHost.js');
  const { createHuldaDressing } = await import('../src/systems/legend/huldaShow.js');
  const { legendStageLocation } = await import('../src/world/legendStage/legendStageLevel.js');
  const { HULDA_IDS } = await import('../src/systems/legend/huldaLaw.js');
  let ms = 1000, left = 0;
  const hurts = [];
  const fakeShow = { open() {}, opening: () => false, moment() {}, cue() {}, win() {}, lose() {}, frame() {}, close() {} };
  const where = legendStageLocation(HULDA_IDS, { key: 'u', px: 1, py: 1 });
  const host = createHuldaHost({
    renderer: { createMesh: () => ({}), destroyMesh() {}, uploadTexture() {}, moveBillboardBatch() {} }, say() {}, enter() {}, leave: () => { left++; },
    loc: () => where, hurt: (s) => hurts.push(s), now: () => ms, note() {}, rand: () => 0.5, sound() {}, plate: () => ({ set() {} }),
    dress: () => createHuldaDressing({ makeShow: () => fakeShow }), zones: () => ({ add() {}, frame() {}, clear() {} }),
  });
  host.stand({ dynamicDraws: [], exitDoors: [], addTeardown() {}, addActivationNamer() {}, collider: { addMesh() {} }, standProfFlats: async () => ({}) }, where);
  const tick = (secs, at) => { for (let t = 0; t < secs; t += 0.05) { ms += 50; host.frame(where, at, { yaw: 0, pitch: 0, eye: [0, 0, 0] }); } };
  tick(0.1, [32, 0, 32]);
  for (let i = 0; i < CAVED_TO_LOSE; i++) {
    host.ask({ part: 'cave' });
    tick(0.2, [32, 0, 32]);
  }
  assert.equal(host.state().mine.lost, true);
  assert.equal(host.state().phase, 'collapse');
  assert.ok(hurts.length >= 1, 'standing in the middle, the charges hit');
  tick(8, [32, 0, 32]);
  assert.equal(left, 1);
});
