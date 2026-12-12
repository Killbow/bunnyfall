// Tests for Sifrit's grey hall (src/systems/legend/aldousLaw.js), Legend chapter 5.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALDOUS_CENTRE, HALL_R, ALDOUS_ARRIVE, ALDOUS_EXIT_AT, RIFT_AT, FORMS, TURN_S, PEN_AT, PEN_R, RATS, RAT_NEED, STOMP_TELL,
  STOMP_R, CHAIN_ANGLES, ANCHOR_R, DOWN_S, DOWN_HITS, TRIPS, STRIKE_REACH, COPY_DELAY, COPY_REACH, COPY_HITS, MAN_S,
  MUMMY_GATES, MUMMY_HITS, MUMMY_GRAB, DONE_HOLD_S, FLEE_AT, FLEE_S, ALDOUS_LINES_AT, ALDOUS_TEXT,
  formOrder, anchorsOf, chainDistance, gateAt, copyAt, keepIn, newStaff, staffStep, formNow, formProgress, ratsCaught,
  scatterRats, raiseChain, strikeGiant, swingAtCopy, strikeMummy, skipForm, onAldousFloor,
} from '../src/systems/legend/aldousLaw.js';

const C = ALDOUS_CENTRE;
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const fixed = (v) => () => v;
/** A repeatable stream of numbers in [0, 1). */
const seeded = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const run = (f, secs, me, rand = fixed(0.5), dt = 0.05) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...staffStep(f, dt, me, rand)); return ev; };
/** A staff whose current form is `form`, just begun. */
const inForm = (form, rand = fixed(0.5)) => {
  const f = newStaff(rand);
  f.order = [form, ...FORMS.filter((x) => x !== form)];
  run(f, TURN_S + 0.05, null, rand);
  assert.equal(f.phase, 'form');
  assert.equal(formNow(f), form);
  return f;
};
const eyeAt = (p) => [p[0], 1.6, p[2]];
const toward = (eye, p) => [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];

test('the hall: arrival, way out and rift on the floor; chains through the middle; gates on the wall', () => {
  assert.ok(onAldousFloor(ALDOUS_ARRIVE) && onAldousFloor(ALDOUS_EXIT_AT) && onAldousFloor(RIFT_AT));
  assert.ok(flat(RIFT_AT, ALDOUS_EXIT_AT) > HALL_R * 1.8, 'the rift faces the way in');
  for (let k = 0; k < CHAIN_ANGLES.length; k++) {
    assert.ok(chainDistance(k, C) < 1e-9, 'every chain crosses the middle');
    for (const a of anchorsOf(k)) { assert.ok(Math.abs(flat(a, C) - ANCHOR_R) < 1e-9); assert.ok(chainDistance(k, a) < 1e-9); }
    assert.ok(chainDistance(k, ALDOUS_ARRIVE) > 1.5, 'no chain runs under the arrival');
  }
  for (let g = 0; g < MUMMY_GATES; g++) assert.ok(onAldousFloor(gateAt(g)) && flat(gateAt(g), C) > HALL_R - 1);
  assert.ok(flat(PEN_AT, C) + PEN_R < HALL_R, 'the sigil pen is inside the hall');
  const p = keepIn([C[0] + 40, 0, C[2]]);
  assert.ok(flat(p, C) < HALL_R);
});

test('the forms come in a shuffled order, every one once, and a different order for another draw', () => {
  const seen = new Set();
  const r = seeded(3);
  for (let i = 0; i < 20; i++) { const o = formOrder(r); assert.deepEqual([...o].sort(), [...FORMS].sort()); seen.add(o.join()); }
  assert.ok(seen.size > 4, 'the order is not fixed');
});

test('the staff announces each form before it begins', () => {
  const f = newStaff(fixed(0.5));
  assert.equal(f.phase, 'turning');
  let ev = run(f, TURN_S - 0.2, null);
  assert.ok(!ev.some((e) => e.kind === 'form'), 'nothing begins during the warning');
  ev = run(f, 0.4, null);
  assert.ok(ev.some((e) => e.kind === 'form' && e.form === formNow(f)));
});

test('rats flee the player, stay in the sigil once there, and ten caught answers the form', () => {
  const f = inForm('rats');
  const r = f.rats[0];
  r.p = [C[0] + 2, 0, C[2]];
  const me = [C[0], 0, C[2]];
  run(f, 0.3, me);
  assert.ok(r.p[0] > C[0] + 2.5, 'the rat ran from the player');
  // Put rats in the pen one at a time; they stay.
  for (let i = 0; i < RAT_NEED - 1; i++) f.rats[i].p = [...PEN_AT];
  run(f, 0.1, null);
  assert.equal(ratsCaught(f), RAT_NEED - 1);
  run(f, 3, null);
  assert.equal(ratsCaught(f), RAT_NEED - 1, 'caught rats stay caught');
  f.rats[RAT_NEED - 1].p = [...PEN_AT];
  const ev = run(f, 0.1, null);
  assert.ok(ev.some((e) => e.kind === 'formDone' && e.form === 'rats'));
  assert.equal(f.done, 1);
  assert.equal(RATS > RAT_NEED, true, 'two may stay loose');
});

test('a swing scatters the rats in front, away from the swinger, and not the ones behind', () => {
  const f = inForm('rats');
  f.rats.forEach((r, i) => { r.p = i === 0 ? [C[0] + 1.5, 0, C[2]] : [C[0] - 1.5, 0, C[2]]; });
  const eye = eyeAt(C);
  const n = scatterRats(f, eye, [1, 0, 0]);
  assert.equal(n, 1);
  assert.ok(f.rats[0].p[0] > C[0] + 3);
  assert.ok(Math.abs(f.rats[1].p[0] - (C[0] - 1.5)) < 1e-9);
});

test('the giant stomps on a warning, trips on a raised chain, and three trips with blows answer him', () => {
  const f = inForm('giant');
  // A stomp: warned, then landing where it was warned.
  const me = [C[0] + 1, 0, C[2]];
  let ev = run(f, 5.2, me);
  const tell = ev.find((e) => e.kind === 'stompTell');
  assert.ok(tell, 'the stomp is warned');
  ev = run(f, STOMP_TELL + 0.1, me);
  const stomp = ev.find((e) => e.kind === 'stomp');
  assert.ok(stomp && flat(stomp.at, tell.at) < 1e-9 && stomp.inside === flat(me, tell.at) <= STOMP_R);
  // A chain only rises in the giant's form, and not again while it cools.
  for (let trip = 0; trip < TRIPS; trip++) {
    f.giant.p = [C[0] - 3, 0, C[2]]; f.giant.stomp = null; f.giant.stompAt = f.t + 99; f.chains.forEach((c) => { c.up = 0; c.cool = 0; });
    // Chain 0 runs at 30 degrees through the middle; the player stands past it from the giant.
    const k = 0, a = CHAIN_ANGLES[k];
    const side = [-Math.sin(a), 0, Math.cos(a)];
    const gs = Math.sign((f.giant.p[0] - C[0]) * side[0] + (f.giant.p[2] - C[2]) * side[2]);
    const lure = [C[0] - side[0] * gs * 3, 0, C[2] - side[2] * gs * 3];
    assert.equal(raiseChain(f, k), true);
    assert.equal(raiseChain(f, k), false, 'cooling');
    ev = run(f, 3, lure);
    assert.ok(ev.some((e) => e.kind === 'trip' && e.k === k), `trip ${trip + 1}`);
    assert.ok(f.giant.down > 0);
    for (let i = 0; i < DOWN_HITS; i++) ev = strikeGiant(f, [f.giant.p[0] + 1.5, 1.6, f.giant.p[2]], [-1, -0.4, 0], fixed(0.5));
  }
  assert.equal(f.done, 1, 'answered after three trips');
  assert.notEqual(f.phase, 'form');
});

test('a downed giant gets up if not struck enough, and is not struck standing', () => {
  const f = inForm('giant');
  assert.equal(strikeGiant(f, eyeAt(C), [1, 0, 0], fixed(0.5)).length, 0, 'standing, blows do nothing');
  f.giant.down = DOWN_S; f.giant.p = [C[0] + 1.5, 0, C[2]];
  strikeGiant(f, eyeAt(C), [1, -0.4, 0], fixed(0.5));
  assert.equal(f.giant.hits, 1);
  const ev = run(f, DOWN_S, [C[0] - 5, 0, C[2]]);
  assert.ok(ev.some((e) => e.kind === 'rise'));
  assert.equal(f.giant.hits, 0);
  assert.equal(f.giant.trips, 0);
});

test('the copy stands mirrored, its reach outlasts the player\'s, and a hit then a step back is the answer', () => {
  assert.ok(COPY_REACH > STRIKE_REACH, 'no spot to trade blows from');
  const f = inForm('copy');
  const me = [C[0] + 1.2, 0, C[2]];
  assert.ok(flat(copyAt(me), [C[0] - 1.2, 0, C[2]]) < 1e-9);
  const eye = eyeAt(me), at = copyAt(me);
  // Swing and stay: hit, then hit back a beat later.
  let ev = swingAtCopy(f, eye, toward(eye, [at[0], 1.2, at[2]]), me);
  assert.ok(ev.some((e) => e.kind === 'copyHit'));
  ev = run(f, COPY_DELAY - 0.2, me);
  assert.ok(!ev.some((e) => e.kind === 'echo'), 'a beat late');
  ev = run(f, 0.3, me);
  assert.ok(ev.some((e) => e.kind === 'echo' && e.inside));
  // Swing and step back out of the ring.
  const out = [C[0] + COPY_REACH / 2 + 0.3, 0, C[2]];
  swingAtCopy(f, eye, toward(eye, [at[0], 1.2, at[2]]), me);
  ev = run(f, COPY_DELAY + 0.1, out);
  assert.ok(ev.some((e) => e.kind === 'echo' && !e.inside));
  // A swing from too far out cannot reach it.
  const far = [C[0] + 3, 0, C[2]], fe = eyeAt(far), fa = copyAt(far);
  ev = swingAtCopy(f, fe, toward(fe, [fa[0], 1.2, fa[2]]), far);
  assert.ok(!ev.some((e) => e.kind === 'copyHit'));
  while (f.copy.hits < COPY_HITS) swingAtCopy(f, eye, toward(eye, [at[0], 1.2, at[2]]), me);
  ev = run(f, 0.1, out);
  assert.ok(ev.some((e) => e.kind === 'formDone' && e.form === 'copy'));
});

test('the frightened man: mummies walk at him, blows put them down, grabs shake him, and he breaks and starts again', () => {
  const f = inForm('man');
  let ev = run(f, 2, null);
  assert.ok(ev.some((e) => e.kind === 'mummy'));
  const mu = f.man.mummies[0];
  const start = flat(mu.p, C);
  run(f, 1, null);
  assert.ok(flat(mu.p, C) < start, 'walking at him');
  // Strike the mummy from beside it.
  mu.p = [C[0] + 4, 0, C[2]];
  const eye = [C[0] + 2.5, 1.6, C[2]];
  for (let i = 0; i < MUMMY_HITS; i++) ev = strikeMummy(f, eye, [1, -0.3, 0]);
  assert.ok(ev.some((e) => e.kind === 'mummyDown'));
  assert.ok(!f.man.mummies.includes(mu));
  // Enough grabs break him and the form starts over.
  const need = Math.ceil(1 / MUMMY_GRAB);
  f.man.mummies = Array.from({ length: need }, () => ({ p: [C[0] + 0.5, 0, C[2]], hp: MUMMY_HITS }));
  ev = run(f, 0.1, null);
  assert.ok(ev.some((e) => e.kind === 'break' && e.n === 1));
  assert.equal(f.man.t < 0.2, true);
  assert.equal(f.man.nerve, 1);
  // Left alone with nothing coming, thirty seconds answer the form.
  f.man.spawnAt = 1e9;
  ev = run(f, MAN_S + 0.2, null);
  assert.ok(ev.some((e) => e.kind === 'formDone' && e.form === 'man'));
});

test('after the fourth form the staff drops, he flees, and the fight ends a while after', () => {
  const f = newStaff(fixed(0.5));
  const all = [];
  for (let i = 0; i < FORMS.length; i++) { all.push(...skipForm(f, fixed(0.5))); all.push(...run(f, 0.1, null)); all.push(...skipForm(f, fixed(0.5))); }
  assert.equal(all.filter((e) => e.kind === 'formDone').length, FORMS.length);
  assert.ok(all.some((e) => e.kind === 'drop'));
  assert.equal(f.phase, 'fleeing');
  assert.equal(formProgress(f), 0);
  assert.ok(FLEE_AT + FLEE_S < DONE_HOLD_S && ALDOUS_LINES_AT.every((x) => x < DONE_HOLD_S), 'he is gone and has spoken before the way home');
  const ev = run(f, DONE_HOLD_S + 0.2, null);
  assert.ok(ev.some((e) => e.kind === 'done'));
});

test('pranks: the staff sometimes turns the party between forms, harmlessly', () => {
  const f = inForm('copy', fixed(0.1));
  const ev = skipForm(f, fixed(0.1));
  assert.ok(ev.some((e) => e.kind === 'prank'));
  assert.ok(!ev.some((e) => e.hurt));
  const g = inForm('copy', fixed(0.9));
  assert.ok(!skipForm(g, fixed(0.9)).some((e) => e.kind === 'prank'));
});

test('every text has an English line and a key under legend.aldous', () => {
  for (const [k, [en, key]] of Object.entries(ALDOUS_TEXT)) { assert.ok(en.length > 3, k); assert.ok(key.startsWith('legend.aldous.'), k); }
});

test('the host stands the hall, answers four forms through the probe, notes the find and leaves', async () => {
  const { createAldousHost } = await import('../src/systems/legend/aldousHost.js');
  const { createAldousDressing } = await import('../src/systems/legend/aldousShow.js');
  const { ALDOUS_IDS } = await import('../src/systems/legend/aldousLaw.js');
  const { legendStageLocation } = await import('../src/world/legendStage/legendStageLevel.js');
  let ms = 1000, left = 0;
  const said = [], notes = [], moved = [];
  const fakeShow = { open() {}, opening: () => false, moment() {}, cue() {}, win() {}, lose() {}, frame() {}, close() {} };
  const where = legendStageLocation(ALDOUS_IDS, { key: 't', px: 1, py: 1 });
  const host = createAldousHost({
    renderer: { createMesh: () => ({}), destroyMesh() {}, uploadTexture() {}, moveBillboardBatch: (b, p) => moved.push([b, p]) },
    say: (x) => said.push(x), enter() {}, leave: () => { left++; }, loc: () => where, hurt() {}, now: () => ms,
    note: (a) => notes.push(a), rand: () => 0.5, sound() {}, plate: () => ({ set() {} }),
    dress: () => createAldousDressing({ makeShow: () => fakeShow }), zones: () => ({ add() {}, frame() {}, clear() {} }),
  });
  assert.ok(host.isHere(where));
  const draws = [];
  const ctx = { dynamicDraws: draws, exitDoors: [], addTeardown() {}, addActivationNamer() {}, collider: { addMesh() {} },
    standProfFlats: async (a, r) => ({ archive: a, record: r }) };
  host.stand(ctx, where);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(draws.length >= 2 + 2 * CHAIN_ANGLES.length + 1, 'the hall, its dressing, the chains and the staff');
  assert.equal(ctx.exitDoors.length, 1);
  assert.equal(host.state().figures.length, 6, 'every figure the staff makes of him');
  const tick = (secs, at = [C[0], 0, C[2] + 6]) => { for (let t = 0; t < secs; t += 0.05) { ms += 50; host.frame(where, at, { yaw: 0, pitch: 0, eye: [at[0], 1.6, at[2]] }); } };
  tick(0.2);
  for (let i = 0; i < FORMS.length; i++) {
    host.ask({ part: 'next' });
    tick(0.2);
    assert.equal(host.state().staff.phase, 'form');
    host.ask({ part: 'next' });
    tick(0.2);
  }
  assert.equal(host.state().staff.phase, 'fleeing');
  assert.deepEqual(notes, ['wabbajack-found']);
  assert.ok(moved.some(([b, p]) => b.archive === 182 && b.record === 23 && p[0][1] > 0), 'Aldous stood in the hall');
  tick(DONE_HOLD_S + 1);
  assert.equal(left, 1);
  assert.ok(said.some((x) => /Rodney/.test(x)), 'his lines on the way out');
});
