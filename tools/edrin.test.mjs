// Tests for Hale's Post (src/systems/legend/edrinLaw.js), Legend chapter 6, and the Legend memory (legendMemory.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EDRIN_CENTRE, NORTH_Z, SOUTH_Z, YARD_HALF_W, EDRIN_ARRIVE, EDRIN_EXIT_AT, BARRACKS, POSTS, POST_H, BRAZIERS, STANDARD_AT,
  EDRIN_AT_GATE, EDRIN_ON_WALL, SOLDIER_HITS, SOLDIER_REACH, SOLDIER_WIND_S, BEAT_HITS, AIM_S, BOLT_FIRST, TRUCE_S, DAWN_S,
  EDGE_START, EDGE_MIN, HOLD_GAP, PUSH_M, LEAK, FALL_S, ANSWER_S, REST_S, EDRIN_GUARD_S, EDRIN_TEXT,
  newPost, postStep, swing, lightBrazier, answer, skipTo, kneeling, isLit, inBlight, inYard, onRoad, dawnFrac, offLine,
} from '../src/systems/legend/edrinLaw.js';
import { legendRemember, legendRecall, restoreLegendMemory, LEGEND_MEMORY_MAX } from '../src/systems/legend/legendMemory.js';

const C = EDRIN_CENTRE;
const fixed = (v) => () => v;
const run = (f, secs, me, rand = fixed(0.5), dt = 0.05) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...postStep(f, dt, me, rand)); return ev; };
const eyeAt = (p) => [p[0], 1.6, p[2]];
const toward = (eye, p) => [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
/** A spot on the yard floor beside crossbow post k, toward the yard's middle. */
const besidePost = (k) => { const p = POSTS[k], dx = Math.sign(C[0] - p[0]), dz = Math.sign(C[2] - p[2]); return [p[0] + dx * 1.9, 0, p[2] + dz * 1.9]; };
const strikePost = (f, k, n) => { const me = besidePost(k), eye = eyeAt(me); let ev = []; for (let i = 0; i < n; i++) ev = ev.concat(swing(f, eye, toward(eye, [POSTS[k][0], POST_H + 1, POSTS[k][2]]))); return ev; };

test('the fort: the arrival and the way out in the yard, the gate north, the braziers on the road, the posts in the corners', () => {
  assert.ok(inYard(EDRIN_ARRIVE) && inYard([EDRIN_EXIT_AT[0], 0, EDRIN_EXIT_AT[2] - 0.2]));
  for (const b of BRAZIERS) assert.ok(onRoad(b), 'every brazier is on the road');
  for (let i = 1; i < BRAZIERS.length; i++) assert.ok(BRAZIERS[i][2] < BRAZIERS[i - 1][2], 'the braziers run north up the road');
  assert.ok(EDGE_START < BRAZIERS[BRAZIERS.length - 1][2] - HOLD_GAP, 'the night starts with every brazier outside the blight');
  for (const p of POSTS) { assert.ok(inYard(p)); assert.ok(Math.abs(p[0] - C[0]) > YARD_HALF_W - 3, 'a post stands by a wall'); }
  for (const d of BARRACKS) assert.ok(Math.abs(Math.abs(d[0] - C[0]) - YARD_HALF_W) < 0.5, 'a barracks door is in a side wall');
  assert.ok(inYard(STANDARD_AT) && inYard(EDRIN_AT_GATE) && EDRIN_ON_WALL[2] > NORTH_Z && EDRIN_ON_WALL[1] > 2);
  assert.ok(EDRIN_ARRIVE[2] < SOUTH_Z && EDRIN_ARRIVE[2] > NORTH_Z + 10);
});

test('soldiers come from the barracks, wind up a blow that is shown, and fall to SOLDIER_HITS blows', () => {
  const f = newPost();
  const me = [C[0], 0, C[2]];
  let ev = run(f, 2, me);
  assert.ok(ev.some((e) => e.kind === 'soldier'));
  const s = f.soldiers[0];
  s.p = [me[0] + SOLDIER_REACH - 0.2, 0, me[2]];
  ev = run(f, 0.1, me);
  assert.ok(ev.some((e) => e.kind === 'wind'), 'a blow is wound up first');
  ev = run(f, SOLDIER_WIND_S, me);
  assert.ok(ev.some((e) => e.kind === 'blow' && e.inside));
  // Struck down.
  s.p = [me[0] + 1.5, 0, me[2]]; s.wind = 0; s.cool = 99;
  const eye = eyeAt(me);
  for (let i = 0; i < SOLDIER_HITS; i++) ev = swing(f, eye, [1, -0.3, 0]);
  assert.ok(ev.some((e) => e.kind === 'soldierDown'));
  assert.ok(!f.soldiers.includes(s));
});

test('a crossbowman aims along a shown line and the bolt lands on that line only', () => {
  const f = newPost();
  const me = [C[0], 0, C[2]];
  const ev = run(f, BOLT_FIRST[0] + 0.1, me);
  const aim = ev.find((e) => e.kind === 'aim');
  assert.ok(aim, 'it aims first');
  const stay = run(f, AIM_S, me);
  assert.ok(stay.some((e) => e.kind === 'bolt' && e.k === aim.k && e.inside), 'standing on the line, it lands');
  // Stepped off the line: it misses.
  const g = newPost();
  run(g, BOLT_FIRST[0] + 0.1, me);
  const off = run(g, AIM_S, [me[0], 0, me[2] + 3]).find((e) => e.kind === 'bolt');
  assert.ok(off && !off.inside);
  const { off: o, along } = offLine([0, 0, 0], [10, 0, 0], [5, 0, 0.3]);
  assert.ok(o < 0.31 && along === 5);
});

test('beaten crossbowmen kneel; all four kneeling ends the test; a blow on a kneeler calls them all up again', () => {
  const f = newPost();
  strikePost(f, 0, BEAT_HITS);
  assert.equal(f.crossbows[0].kneel, true);
  assert.equal(kneeling(f), 1);
  // A blow on him now: every crossbowman stands again.
  const ev = strikePost(f, 0, 1);
  assert.ok(ev.some((e) => e.kind === 'slain') && ev.some((e) => e.kind === 'rally'));
  assert.equal(kneeling(f), 0);
  assert.equal(f.rallies, 1);
  for (let k = 0; k < POSTS.length; k++) strikePost(f, k, BEAT_HITS);
  assert.equal(f.phase, 'truce');
  assert.equal(f.soldiers.length, 0);
  run(f, TRUCE_S + 0.1, null);
  assert.equal(f.phase, 'night');
});

test('a kneeling crossbowman never looses', () => {
  const f = newPost();
  strikePost(f, 1, BEAT_HITS);
  const ev = run(f, 20, [C[0], 0, C[2]]);
  assert.ok(!ev.some((e) => (e.kind === 'aim' || e.kind === 'bolt') && e.k === 1));
});

test('the night: the edge creeps to the first lit brazier and stops there, burning it down; out, it creeps on', () => {
  const f = newPost('night');
  const far = BRAZIERS.length - 1;
  f.spawnAt = 1e9;
  run(f, 8, null);
  assert.ok(Math.abs(f.edge - (BRAZIERS[far][2] - HOLD_GAP)) < 1e-6, 'held a pace short of the brazier');
  assert.ok(f.fuel[far] < f.fuel[0], 'the pressed brazier burns faster');
  const ev = run(f, 15, null);
  assert.ok(ev.some((e) => e.kind === 'out' && e.k === far && e.why === 'blight'));
  run(f, 4, null);
  assert.ok(f.edge > BRAZIERS[far][2], 'past it now');
  assert.ok(inBlight(f, far));
  assert.equal(lightBrazier(f, far).length, 0, 'a brazier in the blight cannot be lit');
});

test('lighting a brazier near the edge pushes the blight back up the road', () => {
  const f = newPost('night');
  f.fuel[2] = 0; f.edge = BRAZIERS[2][2] - 2;
  const before = f.edge;
  const ev = lightBrazier(f, 2);
  assert.ok(ev.some((e) => e.kind === 'lit') && ev.some((e) => e.kind === 'push'));
  assert.ok(Math.abs(f.edge - Math.max(EDGE_MIN, before - PUSH_M)) < 1e-9);
  assert.ok(lightBrazier(f, 2).some((e) => e.kind === 'stoke'), 'a lit one is stoked');
  assert.ok(isLit(f, 2));
});

test('creatures snuff the braziers they pass; at the gate Edrin cuts one down, then the gate takes the next', () => {
  const f = newPost('night');
  f.spawnAt = 1e9; f.volleyAt = 1e9;
  f.creatures.push({ p: [BRAZIERS[0][0] + 0.5, 0, BRAZIERS[0][2] - 0.5], hp: 2, snuffed: [], biteAt: 0 });
  let ev = run(f, 0.1, null);
  assert.ok(ev.some((e) => e.kind === 'snuff' && e.k === 0));
  assert.ok(!isLit(f, 0));
  f.creatures = [{ p: [C[0], 0, NORTH_Z - 0.05], hp: 2, snuffed: [], biteAt: 0 }];
  ev = run(f, 0.1, null);
  assert.ok(ev.some((e) => e.kind === 'guard'));
  f.creatures = [{ p: [C[0], 0, NORTH_Z - 0.05], hp: 2, snuffed: [], biteAt: 0 }];
  ev = run(f, 0.1, null);
  assert.ok(ev.some((e) => e.kind === 'leak'));
  assert.ok(Math.abs(f.hold - (1 - LEAK)) < 1e-9);
  assert.ok(EDRIN_GUARD_S > 1);
});

test('a creature stops to fight a player in its way, and two blows put it down', () => {
  const f = newPost('night');
  f.spawnAt = 1e9;
  const me = [C[0], 0, 14];
  f.creatures = [{ p: [C[0], 0, 13], hp: 2, snuffed: [], biteAt: -9 }];
  const ev = run(f, 1, me);
  assert.ok(ev.some((e) => e.kind === 'bite'));
  assert.ok(Math.abs(f.creatures[0].p[2] - 13) < 1e-9, 'it holds where it met the player');
  const eye = eyeAt(me);
  swing(f, eye, [0, -0.4, -1]);
  const down = swing(f, eye, [0, -0.4, -1]);
  assert.ok(down.some((e) => e.kind === 'creatureDown'));
});

test('the gate lost begins the night again; dawn ends it; the question waits, then rest and done', () => {
  const f = newPost('night');
  skipTo(f, 'fall');
  let ev = run(f, 0.1, null);
  assert.ok(ev.some((e) => e.kind === 'fall'));
  assert.equal(f.phase, 'fallen');
  ev = run(f, FALL_S, null);
  assert.ok(ev.some((e) => e.kind === 'night' && e.n === 2));
  assert.equal(f.hold, 1); assert.ok(f.edge < EDGE_START + 0.1); assert.ok(f.dawn < 0.1);
  f.dawn = DAWN_S - 0.05;
  ev = run(f, 0.2, null);
  assert.ok(ev.some((e) => e.kind === 'sunrise'));
  assert.equal(dawnFrac(f), 1);
  assert.equal(swing(f, [0, 0, 0], [1, 0, 0]).length, 0, 'a swing at nothing does not answer');
  const eye = eyeAt([STANDARD_AT[0] + 1.5, 0, STANDARD_AT[2] + 1]);
  ev = swing(f, eye, toward(eye, [STANDARD_AT[0], 1.6, STANDARD_AT[2]]));
  assert.ok(ev.some((e) => e.kind === 'answer' && e.answer === 'guild'));
  ev = run(f, REST_S + 0.1, null);
  assert.ok(ev.some((e) => e.kind === 'done'));
  // Left unanswered, he takes it as the Guild.
  const g = newPost('night'); g.dawn = DAWN_S; run(g, 0.1, null);
  ev = run(g, ANSWER_S + 0.1, null);
  assert.ok(ev.some((e) => e.kind === 'answer' && e.answer === 'guild'));
  // His shield answers "I do".
  const h = newPost('night'); h.dawn = DAWN_S; run(h, 0.1, null);
  const e2 = eyeAt([EDRIN_AT_GATE[0], 0, EDRIN_AT_GATE[2] + 2]);
  assert.ok(swing(h, e2, toward(e2, [EDRIN_AT_GATE[0], 1.1, EDRIN_AT_GATE[2]])).some((e) => e.kind === 'answer' && e.answer === 'me'));
  assert.equal(answer(h, 'guild').length, 0, 'answered once');
});

test('the blight at the gate loses the night too', () => {
  const f = newPost('night');
  f.fuel = f.fuel.map(() => 0); f.spawnAt = 1e9;
  const ev = run(f, 120, null);
  assert.ok(ev.some((e) => e.kind === 'fall' && e.why === 'blight'));
});

test('the Legend memory keeps plain words, a bounded number, and reads a save back', () => {
  restoreLegendMemory(null);
  assert.equal(legendRecall('badge'), null);
  assert.equal(legendRemember('badge', 'kept'), true);
  assert.equal(legendRecall('badge'), 'kept');
  assert.equal(legendRemember('Badge', 'kept'), false);
  assert.equal(legendRemember('badge', 'not a word'), false);
  for (let i = 0; i < LEGEND_MEMORY_MAX + 4; i++) legendRemember(`k${i}`, 'v');
  restoreLegendMemory({ kept: { badge: 'returned', bad: 7, 'x y': 'z' } });
  assert.equal(legendRecall('badge'), 'returned');
  assert.equal(legendRecall('bad'), null);
});

test('the quest lines carry a choice from one chapter to the next', async () => {
  const { LegendMemory } = await import('../src/systems/legend/legendActions.js');
  restoreLegendMemory(null);
  const q1 = { qs: { stage: null, objectives: {}, choices: { badge: 'kept' }, convo: {}, talked: [], acts: {}, ending: null } };
  const keep = new LegendMemory(null).createNew('legend keep badge', q1);
  keep.update(null);
  assert.equal(legendRecall('badge'), 'kept');
  const q6 = { qs: { stage: null, objectives: {}, choices: {}, convo: {}, talked: [], acts: {}, ending: null } };
  new LegendMemory(null).createNew('legend recall badge', q6).update(null);
  assert.equal(q6.qs.choices.badge, 'kept');
  restoreLegendMemory(null);
  const q7 = { qs: { stage: null, objectives: {}, choices: {}, convo: {}, talked: [], acts: {}, ending: null } };
  new LegendMemory(null).createNew('legend recall badge', q7).update(null);
  assert.equal(q7.qs.choices.badge, 'unknown');
});

test('every text has an English line and a key under legend.edrin', () => {
  for (const [k, [en, key]] of Object.entries(EDRIN_TEXT)) { assert.ok(en.length > 3, k); assert.ok(key.startsWith('legend.edrin.'), k); }
});

test('the host stands the post, plays the test, the truce by the badge, the night and dawn, remembers the answer and leaves', async () => {
  const { createEdrinHost } = await import('../src/systems/legend/edrinHost.js');
  const { createEdrinDressing } = await import('../src/systems/legend/edrinShow.js');
  const { EDRIN_IDS } = await import('../src/systems/legend/edrinLaw.js');
  const { legendStageLocation } = await import('../src/world/legendStage/legendStageLevel.js');
  let ms = 1000, left = 0;
  const said = [], notes = [], moved = [], kept = {};
  const fakeShow = { open() {}, opening: () => false, moment() {}, cue() {}, win() {}, lose() {}, frame() {}, close() {} };
  const where = legendStageLocation(EDRIN_IDS, { key: 't', px: 1, py: 1 });
  const host = createEdrinHost({
    renderer: { createMesh: () => ({}), destroyMesh() {}, uploadTexture() {}, moveBillboardBatch: (b, p) => moved.push([b, p]) },
    say: (x) => said.push(x), enter() {}, leave: () => { left++; }, loc: () => where, hurt() {}, now: () => ms,
    note: (a) => notes.push(a), rand: () => 0.5, sound() {}, plate: () => ({ set() {} }),
    dress: () => createEdrinDressing({ makeShow: () => fakeShow }), zones: () => ({ add() {}, frame() {}, clear() {} }),
    recall: (k) => (k === 'badge' ? 'kept' : null), remember: (k, v) => { kept[k] = v; },
  });
  assert.ok(host.isHere(where));
  const draws = [];
  const ctx = { dynamicDraws: draws, exitDoors: [], addTeardown() {}, addActivationNamer() {}, collider: { addMesh() {} },
    standProfFlats: async (a, r) => ({ archive: a, record: r }) };
  host.stand(ctx, where);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(draws.length >= 2 + BRAZIERS.length + 5, 'the fort, its dressing and the movers');
  assert.equal(ctx.exitDoors.length, 1);
  assert.equal(host.state().figures.length, 5);
  const tick = (secs, at = [C[0], 0, C[2] + 4]) => { for (let t = 0; t < secs; t += 0.05) { ms += 50; host.frame(where, at, { yaw: 0, pitch: 0, eye: [at[0], 1.6, at[2]] }); } };
  tick(0.2);
  assert.equal(host.state().post.phase, 'test');
  // The crossbowmen kneel to real swings.
  for (let k = 0; k < POSTS.length; k++) { const me = besidePost(k), eye = eyeAt(me); for (let i = 0; i < BEAT_HITS; i++) host.swing(eye, toward(eye, [POSTS[k][0], POST_H + 1, POSTS[k][2]])); }
  tick(0.1);
  assert.equal(host.state().post.phase, 'truce');
  assert.deepEqual(notes, ['edrin-trust']);
  tick(TRUCE_S + 0.5);
  assert.ok(said.some((x) => /James's/.test(x)), 'the kept badge\'s words');
  assert.equal(host.state().post.phase, 'night');
  const dark = host.state().ambient[0];
  host.ask({ part: 'dawn' });
  tick(0.3);
  assert.equal(host.state().post.phase, 'ask');
  assert.ok(host.state().ambient[0] > dark, 'dawn is lighter than the night');
  host.ask({ part: 'answer' });
  tick(REST_S + 0.5);
  assert.deepEqual(notes, ['edrin-trust', 'edrin-dawn']);
  assert.equal(kept.road, 'guild');
  assert.equal(left, 1);
  assert.ok(said.some((x) => /anchor/.test(x)));
  assert.ok(moved.some(([b, p]) => b.archive === 488 && p[0][1] > 0), 'Edrin stood in the fort');
});

test('a return to the night skips the gate\'s test', async () => {
  const { createEdrinHost } = await import('../src/systems/legend/edrinHost.js');
  const { createEdrinDressing } = await import('../src/systems/legend/edrinShow.js');
  const { EDRIN_IDS } = await import('../src/systems/legend/edrinLaw.js');
  const { legendStageLocation } = await import('../src/world/legendStage/legendStageLevel.js');
  let inside = false;
  const where = legendStageLocation(EDRIN_IDS, { key: 'u', px: 1, py: 1 });
  const fakeShow = { open() {}, opening: () => false, moment() {}, cue() {}, win() {}, lose() {}, frame() {}, close() {} };
  const host = createEdrinHost({
    renderer: { createMesh: () => ({}), destroyMesh() {}, moveBillboardBatch() {} }, say() {}, enter: () => { inside = true; }, leave() {},
    loc: () => (inside ? where : null), now: () => 1000, rand: () => 0.5, sound() {}, plate: () => ({ set() {} }), note() {},
    dress: () => createEdrinDressing({ makeShow: () => fakeShow }), zones: () => ({ add() {}, frame() {}, clear() {} }), recall: () => null, remember() {},
  });
  host.ask({ part: 'dawn' });
  assert.equal(inside, true);
  host.stand({ dynamicDraws: [], exitDoors: [], addTeardown() {}, addActivationNamer() {}, collider: { addMesh() {} }, standProfFlats: async () => ({}) }, where);
  assert.equal(host.state().post.phase, 'night');
});
