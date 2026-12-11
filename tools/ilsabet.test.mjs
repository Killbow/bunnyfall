// Tests for the Heart (src/systems/legend/ilsabetLaw.js), Legend chapter 9, and its host.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HEART_CENTRE, SQUARE_R, HEART_ARRIVE, HEART_EXIT_AT, DOORS, DOOR_HITS, CARRY_MAX, LAMPS, LAMP_POSTS, TEND_S, OIL_S, HIDES,
  CALM_S, CALM_R, FRIGHT_GRACE, FIND_S, FOUND_HAZE, LOSE_R, SAFE_R, READ_S, ANSWER_S, HAZE_STEP_S, STAGGER_S, ILSABET_TEXT, ILSABET_PEOPLE,
  newHeart, heartStep, swing, skipTo, litCount, hazeTier, drainRate, seenFrac, inSquare,
} from '../src/systems/legend/ilsabetLaw.js';

const C = HEART_CENTRE;
const fixed = (v) => () => v;
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const run = (f, secs, me, rand = fixed(0.5), dt = 0.05) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...heartStep(f, dt, typeof me === 'function' ? me(f) : me, rand)); return ev; };
/** Feet just in front of door k, on the Heart's side. */
const atDoor = (k) => { const d = DOORS[k], u = flat(d, C); return [d[0] + ((C[0] - d[0]) / u) * 1.2, 0, d[2] + ((C[2] - d[2]) / u) * 1.2]; };
const atLamp = (k) => { const p = LAMP_POSTS[k], u = flat(p, C); return [p[0] - ((p[0] - C[0]) / u) * 0.8, 0, p[2] - ((p[2] - C[2]) / u) * 0.8]; };
const hitDoor = (f, k) => { const me = atDoor(k), eye = [me[0], 1.6, me[2]], d = DOORS[k]; return swing(f, eye, [d[0] - eye[0], 1.2 - eye[1], d[2] - eye[2]]); };
/** Opens door k, takes its lantern, and lights post j with it. */
const fetchAndLight = (f, k, j) => {
  for (let i = 0; i < DOOR_HITS; i++) hitDoor(f, k);
  heartStep(f, 0.05, atDoor(k), fixed(0.5));
  return run(f, TEND_S + 0.2, atLamp(j));
};

test('the square: arrival and way out, doors on its edge, posts round the ring, cellars between, nothing in the way in', () => {
  assert.ok(inSquare(HEART_ARRIVE));
  assert.ok(flat(HEART_EXIT_AT, C) > SQUARE_R);
  assert.equal(DOORS.length, 8);
  for (const d of DOORS) { assert.ok(flat(d, C) < SQUARE_R && flat(d, C) > 12); assert.ok(!(Math.abs(d[0] - C[0]) < 2 && d[2] > C[2]), 'no door across the way in'); }
  assert.equal(LAMP_POSTS.length, LAMPS);
  for (const h of HIDES) for (const p of LAMP_POSTS) assert.ok(flat(h, p) > 3, 'a cellar is not under a post');
});

test('two blows open a boarded door; walking up takes its lantern; a player carries at most two', () => {
  const f = newHeart();
  const ev = hitDoor(f, 0);
  assert.equal(ev[0].kind, 'doorHit');
  assert.equal(f.open[0], false);
  assert.ok(hitDoor(f, 0).some((e) => e.kind === 'door'));
  const took = heartStep(f, 0.05, atDoor(0), fixed(0.5));
  assert.ok(took.some((e) => e.kind === 'take'));
  assert.equal(f.carry, 1);
  for (const k of [1, 3]) { hitDoor(f, k); hitDoor(f, k); heartStep(f, 0.05, atDoor(k), fixed(0.5)); }
  assert.equal(f.carry, CARRY_MAX);
  assert.equal(f.taken[3], false, 'the third lantern waits');
});

test('standing at a post with a lantern lights it and shows one of her people; an empty-handed player cannot', () => {
  const f = newHeart();
  let ev = run(f, TEND_S + 0.2, atLamp(0));
  assert.ok(!ev.some((e) => e.kind === 'lit'));
  ev = fetchAndLight(f, 0, 0);
  const lit = ev.find((e) => e.kind === 'lit');
  assert.ok(lit && lit.first && lit.k === 0);
  assert.equal(litCount(f), 1);
  assert.equal(f.carry, 0);
  assert.equal(ILSABET_PEOPLE.length, LAMPS);
});

test('lanterns burn down, faster as the haze thickens; tending tops them up; one gone out is lit again without a new lantern', () => {
  const f = newHeart();
  fetchAndLight(f, 0, 0);
  assert.equal(hazeTier(f), 0);
  const d0 = drainRate(f);
  skipTo(f, 'haze'); skipTo(f, 'haze');
  assert.equal(hazeTier(f), 2);
  assert.ok(drainRate(f) > d0);
  const far = [C[0], 0, C[2] + 13];
  const ev = run(f, OIL_S, far);
  assert.ok(ev.some((e) => e.kind === 'out' && e.k === 0));
  assert.equal(f.lamps[0].placed, true);
  const again = run(f, TEND_S + 0.2, atLamp(0));
  assert.ok(again.some((e) => e.kind === 'lit' && !e.first), 'lit again from the post itself');
  f.lamps[0].oil = 5;
  run(f, 2.5, atLamp(0));
  assert.ok(f.lamps[0].oil > OIL_S * 0.9);
});

test('a frightened person walks to a lit lantern and puts it out, unless a player stands still beside them', () => {
  const f = newHeart();
  fetchAndLight(f, 0, 0); fetchAndLight(f, 1, 1);
  let ev = run(f, FRIGHT_GRACE + 0.2, atLamp(0));
  const fr = ev.find((e) => e.kind === 'fright');
  assert.ok(fr, 'she sends someone after the second lantern');
  // Left alone, they reach the light.
  const g = JSON.parse(JSON.stringify(f));
  ev = run(g, 30, [C[0], 0, C[2] + 13]);
  assert.ok(ev.some((e) => e.kind === 'snuffed'));
  // A player walking beside them does not calm them; standing still does.
  const x = f.frights[0], near = [x.p[0] + 1, 0, x.p[2]];
  let wobble = 0;
  run(f, CALM_S + 1, () => [near[0] + (wobble++ % 2 ? 0.2 : -0.2), 0, near[2]]);
  assert.ok(f.frights.length >= 1 && f.frights[0].calm < CALM_S);
  const still = [f.frights[0].p[0] + 1, 0, f.frights[0].p[2]];
  ev = run(f, CALM_S + 0.3, still);
  assert.ok(ev.some((e) => e.kind === 'calmed'));
  assert.ok(flat(still, x.p) <= CALM_R);
});

test('a creature makes for a cellar and finds it if left; led away to the edge, clear of every cellar, it loses the scent', () => {
  const f = newHeart();
  skipTo(f, 'creature');
  let ev = heartStep(f, 0.05, null, fixed(0));
  const sp = ev.find((e) => e.kind === 'creature');
  assert.ok(sp);
  const g = JSON.parse(JSON.stringify(f));
  ev = run(g, 30, null);
  const found = ev.find((e) => e.kind === 'found');
  assert.ok(found);
  assert.ok(g.haze >= FOUND_HAZE);
  // Led: once it is in the square, the player walks up, then backs away to the edge between two cellars.
  run(f, 3, null);
  const c = f.creatures[0];
  run(f, 0.1, [c.p[0] + 2, 0, c.p[2]]);
  assert.equal(f.creatures[0].follow, true);
  const goal = [C[0] + Math.cos(Math.PI / 2) * 14.5, 0, C[2] + Math.sin(Math.PI / 2) * 14.5];
  assert.ok(HIDES.every((h) => flat(h, goal) >= SAFE_R) && flat(goal, C) >= LOSE_R);
  let lost = false;
  for (let i = 0; i < 2000 && !lost; i++) {
    const cr = f.creatures[0];
    if (!cr) break;
    // Keep two metres ahead of it, walking toward the goal.
    const d = flat(cr.p, goal) || 1, me = [cr.p[0] + ((goal[0] - cr.p[0]) / d) * 2, 0, cr.p[2] + ((goal[2] - cr.p[2]) / d) * 2];
    lost = heartStep(f, 0.05, me, fixed(0.5)).some((e) => e.kind === 'lost');
  }
  assert.ok(lost, 'it loses the scent');
});

test('a blow staggers a creature without hurting it', () => {
  const f = newHeart();
  skipTo(f, 'creature');
  heartStep(f, 0.05, null, fixed(0));
  const c = f.creatures[0], eye = [c.p[0] + 1.5, 1.6, c.p[2]];
  const ev = swing(f, eye, [-1, -0.4, 0]);
  assert.ok(ev.some((e) => e.kind === 'stagger'));
  assert.ok(f.creatures[0].stun > 0 && f.creatures[0].stun <= STAGGER_S);
  assert.equal(f.creatures.length, 1);
});

test('all eight lit, she is seen; reading before her while the light holds ends it; a blow on her puts every lantern out', () => {
  const f = newHeart();
  assert.equal(seenFrac(f), 0);
  skipTo(f, 'light');
  assert.ok(seenFrac(f) > 0 && seenFrac(f) < 1, 'a glimpse');
  let ev = skipTo(f, 'seen');
  assert.ok(ev.some((e) => e.kind === 'seen'));
  assert.equal(f.phase, 'seen');
  // A blow on her: the dark.
  const g = JSON.parse(JSON.stringify(f));
  ev = swing(g, [C[0], 1.6, C[2] + 2], [0, 0, -1]);
  assert.ok(ev.some((e) => e.kind === 'darkened'));
  assert.equal(litCount(g), 0);
  assert.equal(g.phase, 'light');
  // Reading: only before her, only while every lantern burns. (A partner keeps her frightened people back.)
  f.frightAt = Infinity;
  const before = [C[0], 0, C[2] + 2];
  run(f, 1, [C[0], 0, C[2] + 9]);
  assert.equal(f.read, 0);
  f.lamps[3].lit = false;
  run(f, 1, before);
  assert.equal(f.read, 0, 'paused while a lantern is out');
  f.lamps[3].lit = true; f.lamps[3].oil = OIL_S;
  ev = run(f, READ_S + 0.5, before);
  const pleas = ev.filter((e) => e.kind === 'plea').map((e) => e.n);
  assert.deepEqual(pleas, [1, 2, 3, 4]);
  assert.ok(ev.some((e) => e.kind === 'answer'));
  assert.equal(f.phase, 'answer');
  ev = run(f, ANSWER_S + 0.2, before);
  assert.ok(ev.some((e) => e.kind === 'done'));
});

test('while she is seen she sends her people at the light, and a lantern put out stops the reading', () => {
  const f = newHeart();
  skipTo(f, 'seen');
  const ev = run(f, 12, [C[0], 0, C[2] + 2]);
  assert.ok(ev.some((e) => e.kind === 'fright') && ev.some((e) => e.kind === 'snuffed'));
  assert.ok(f.read > 0 && f.read < READ_S, 'the reading stopped short');
});

test('with three lanterns out she fades from sight again', () => {
  const f = newHeart();
  skipTo(f, 'seen');
  for (const k of [0, 1, 2]) f.lamps[k].lit = false;
  const ev = run(f, 0.1, null);
  assert.ok(ev.some((e) => e.kind === 'fade'));
  assert.equal(f.phase, 'light');
});

test('a shorter read for a reader she knows by James\'s badge', () => {
  const f = newHeart({ readS: READ_S * 0.6 });
  skipTo(f, 'seen');
  f.frightAt = Infinity;
  const ev = run(f, READ_S * 0.6 + 0.3, [C[0], 0, C[2] + 2]);
  assert.ok(ev.some((e) => e.kind === 'answer'));
  assert.equal(HAZE_STEP_S, 60);
});

test('every text has an English line and a key under legend.ilsabet', () => {
  for (const [en, key] of [...Object.values(ILSABET_TEXT), ...ILSABET_PEOPLE]) { assert.ok(en.length > 2); assert.ok(key.startsWith('legend.ilsabet.')); }
});

const hostDeps = async (extra = {}) => {
  const { createIlsabetHost } = await import('../src/systems/legend/ilsabetHost.js');
  const { createIlsabetDressing } = await import('../src/systems/legend/ilsabetShow.js');
  const { ILSABET_IDS } = await import('../src/systems/legend/ilsabetLaw.js');
  const { legendStageLocation } = await import('../src/world/legendStage/legendStageLevel.js');
  const where = legendStageLocation(ILSABET_IDS, { key: 't', px: 1, py: 1 });
  const fakeShow = { open() {}, opening: () => false, moment() {}, cue() {}, win() {}, lose() {}, frame() {}, close() {} };
  const out = { said: [], notes: [], moved: [], hurts: [], left: 0, ms: 1000, where };
  out.host = createIlsabetHost({
    renderer: { createMesh: () => ({}), destroyMesh() {}, uploadTexture() {}, moveBillboardBatch: (b, p) => out.moved.push([b, p]) },
    say: (x) => out.said.push(x), enter() {}, leave: () => { out.left++; }, loc: () => where, hurt: (k) => out.hurts.push(k), now: () => out.ms,
    note: (a) => out.notes.push(a), rand: () => 0.5, sound() {}, plate: () => ({ set() {} }),
    dress: () => createIlsabetDressing({ makeShow: () => fakeShow }), recall: (k) => (k === 'badge' ? 'kept' : null), ...extra,
  });
  return out;
};

test('the host stands the square, lights a lantern by its post, colours each lamp by its lantern, and lets the players go after she answers', async () => {
  const o = await hostDeps();
  const { host, where } = o;
  assert.ok(host.isHere(where));
  const draws = [];
  const ctx = { dynamicDraws: draws, exitDoors: [], addTeardown() {}, addActivationNamer() {}, collider: { addMesh() {} },
    standProfFlats: async (a, r) => ({ archive: a, record: r }) };
  host.stand(ctx, where);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(draws.length >= 2 + LAMPS * 2 + DOORS.length * 2, 'the square, its dressing and the movers');
  assert.equal(ctx.exitDoors.length, 1);
  assert.equal(host.state().figures.length, 2 + 8 + 2);
  const tick = (secs, at) => { for (let t = 0; t < secs; t += 0.05) { o.ms += 50; host.frame(where, at, { yaw: 0, pitch: 0, eye: [at[0], 1.6, at[2]] }); } };
  tick(0.1, HEART_ARRIVE);
  // A real door, a real lantern, a real post.
  const me = atDoor(0), eye = [me[0], 1.6, me[2]], d = DOORS[0];
  host.swing(eye, [d[0] - eye[0], 1.2 - eye[1], d[2] - eye[2]]); host.swing(eye, [d[0] - eye[0], 1.2 - eye[1], d[2] - eye[2]]);
  tick(0.1, me);
  assert.equal(host.state().v.carry, 1);
  const p0 = LAMP_POSTS[0];
  assert.deepEqual([...host.look.lamp(p0[0], 3, p0[2])], [0.04, 0.03, 0.05], 'a post with no lantern is dark');
  tick(TEND_S + 0.3, atLamp(0));
  assert.equal(host.state().v.lamps[0].lit, true);
  assert.ok(host.look.lamp(p0[0], 3, p0[2])[0] > 1, 'its lamp burns');
  assert.ok(o.said.some((x) => /Pip/.test(x)), 'the first lantern shows Pip');
  host.ask({ part: 'seen' });
  assert.ok(o.said.some((x) => /badge/.test(x)), 'she knows the badge the character kept');
  host.ask({ part: 'read' });
  assert.deepEqual(o.notes, ['ilsabet-answered']);
  tick(ANSWER_S + 0.5, HEART_ARRIVE);
  assert.equal(o.left, 1);
  assert.ok(o.said.some((x) => /servants/.test(x)));
  assert.ok(o.moved.some(([b, p]) => b.archive === 273 && p[0][1] > 0), 'Ilsabet stood over the fountain');
  assert.ok(o.moved.some(([b, p]) => b.archive === 182 && p[0][1] > 0), 'her people came out');
});
